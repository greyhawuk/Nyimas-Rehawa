import { onSchedule } from 'firebase-functions/v2/scheduler';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

initializeApp();

const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'ai-studio-f0e2b1e3-9320-42c3-9373-8c789bf8b2d6';

/**
 * Scheduled Cloud Function (Cloud Scheduler -> Cloud Functions v2)
 * Runs every hour to dispatch due-soon, due-today, and overdue notifications
 * with strict deduplication via `notificationDispatchLogs` and automatic stop
 * once `status === 'returned'`.
 */
export const scheduledLoanReminderSweep = onSchedule(
  {
    schedule: 'every 60 minutes',
    timeZone: 'Asia/Jakarta',
    region: 'asia-southeast2',
  },
  async () => {
    const db = getFirestore(DATABASE_ID);
    const policySnap = await db.doc('librarySettings/policy').get();
    const policyData = policySnap.data() || {};

    const reminderDaysBeforeDue = Math.max(1, Math.min(14, Number(policyData.reminderDaysBeforeDue ?? 2)));
    const enableDueReminders = policyData.enableDueReminders !== false;
    const enableOverdueAlerts = policyData.enableOverdueAlerts !== false;

    const activeLoansSnap = await db
      .collection('loans')
      .where('status', '==', 'active')
      .limit(500)
      .get();

    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const todayKey = new Date(nowMs).toISOString().slice(0, 10);

    for (const loanDoc of activeLoansSnap.docs) {
      const loan = loanDoc.data();
      const dueDate = loan.dueAt?.toDate ? loan.dueAt.toDate() : null;
      if (!dueDate || typeof loan.userId !== 'string') continue;

      const msUntilDue = dueDate.getTime() - nowMs;
      const daysUntilDue = Math.ceil(msUntilDue / dayMs);

      let kind: 'due_soon' | 'due_today' | 'overdue' | null = null;
      let notifType: 'due_soon' | 'overdue' = 'due_soon';
      let title = '';
      let message = '';
      let dedupKey = '';

      if (msUntilDue < 0 && enableOverdueAlerts) {
        const overdueDays = Math.max(1, Math.floor((nowMs - dueDate.getTime()) / dayMs) + 1);
        const milestone = overdueDays <= 1 ? 'd1' : overdueDays <= 3 ? 'd3' : `w${Math.floor(overdueDays / 7)}`;
        kind = 'overdue';
        notifType = 'overdue';
        dedupKey = `loan_${loanDoc.id}_overdue_${milestone}`;
        title = 'Buku Terlambat Dikembalikan';
        message = `Koleksi "${loan.bookTitle}" telah melewati tanggal jatuh tempo (${overdueDays} hari terlambat). Segera kembalikan atau ajukan perpanjangan.`;
      } else if (msUntilDue >= 0 && enableDueReminders) {
        if (daysUntilDue <= 0 || dueDate.toISOString().slice(0, 10) === todayKey) {
          kind = 'due_today';
          dedupKey = `loan_${loanDoc.id}_due_today_${todayKey}`;
          title = 'Jatuh Tempo Hari Ini';
          message = `Masa pinjam koleksi "${loan.bookTitle}" berakhir hari ini.`;
        } else if (daysUntilDue <= reminderDaysBeforeDue) {
          kind = 'due_soon';
          dedupKey = `loan_${loanDoc.id}_due_soon_${reminderDaysBeforeDue}d`;
          title = 'Pengingat Pengembalian Koleksi';
          message = `Masa pinjam "${loan.bookTitle}" akan berakhir dalam ${daysUntilDue} hari.`;
        }
      }

      if (!kind || !dedupKey) continue;
      const logDocId = dedupKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      const logRef = db.doc(`notificationDispatchLogs/${logDocId}`);

      await db.runTransaction(async (tx) => {
        const existingLog = await tx.get(logRef);
        if (existingLog.exists) return;

        const notifRef = db.doc(`notifications/auto_${logDocId}`);
        tx.set(notifRef, {
          userId: loan.userId,
          title,
          message,
          type: notifType,
          loanId: loanDoc.id,
          dedupKey,
          isRead: false,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.set(logRef, {
          dedupKey,
          loanId: loanDoc.id,
          userId: loan.userId,
          kind,
          createdAt: FieldValue.serverTimestamp(),
        });
      });
    }
  }
);

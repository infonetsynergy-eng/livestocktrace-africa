package africa.livestocktrace.farm;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** Android runs this when a connection returns, even if the app is closed or the phone was restarted. */
public final class SendJob extends JobService {
  private static final int ID = 1;

  static void ask(Context c) {
    JobScheduler s = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
    if (s.getPendingJob(ID) != null) return;
    s.schedule(new JobInfo.Builder(ID, new ComponentName(c, SendJob.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).setBackoffCriteria(60000, JobInfo.BACKOFF_POLICY_EXPONENTIAL).build());
  }

  @Override public boolean onStartJob(final JobParameters p) {
    new Thread(new Runnable() { @Override public void run() { boolean done = false; try { done = Core.get(SendJob.this).syncWaiting(); } catch (RuntimeException e) { /* tried again later */ } jobFinished(p, !done); } }).start();
    return true;
  }
  @Override public boolean onStopJob(JobParameters p) { return true; }
}

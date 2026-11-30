import StravaHeatmap from '../../components/StravaHeatmap';
import { readCachedStats } from '../../lib/strava';

export const metadata = {
  title: 'Strava — Matt Digel',
  description: 'Selected Strava run stats.',
};

export const dynamic = 'force-dynamic';
const FEATURED_PR_NAMES = ['400m', '1 mile', '5K', '10K'];

function formatMiles(meters) {
  if (meters == null) return '—';
  const miles = meters / 1609.344;
  return miles >= 100 ? miles.toFixed(0) : miles.toFixed(1);
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'America/New_York',
  });
}

function formatDuration(seconds) {
  if (seconds == null) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return s > 0 ? `${m}m ${String(s).padStart(2, '0')}s` : `${m}m`;
  return `${s}s`;
}

function formatPace(distanceMeters, movingTimeSeconds) {
  if (!distanceMeters || !movingTimeSeconds) return null;
  const miles = distanceMeters / 1609.344;
  if (miles <= 0) return null;
  const secPerMile = movingTimeSeconds / miles;
  const m = Math.floor(secPerMile / 60);
  const s = Math.round(secPerMile % 60);
  return `${m}:${String(s).padStart(2, '0')}/mi`;
}

function TypeCountRow({ label, ytd, all }) {
  return (
    <li className="flex items-baseline justify-between gap-4 py-3 border-b border-border">
      <span className="text-sm text-foreground">{label}</span>
      <span className="text-sm text-gray-500 tabular-nums">
        <span className="text-foreground">{(ytd ?? 0).toLocaleString()}</span>
        <span className="text-gray-300 mx-2">YTD</span>
        <span className="text-foreground">{(all ?? 0).toLocaleString()}</span>
        <span className="text-gray-300 ml-2">all</span>
      </span>
    </li>
  );
}

export default async function StravaPage() {
  const stats = await readCachedStats();
  const hasData = Boolean(stats.syncedAt && stats.totals);
  const activities = stats.recentActivities || [];
  const personalRecords = stats.personalRecords || [];
  const featuredPersonalRecords = FEATURED_PR_NAMES.map((name) =>
    personalRecords.find((record) => record.name === name)
  ).filter(Boolean);
  const activityCounts = stats.activityCounts || {
    ytd: { run: 0, ride: 0, hiit: 0 },
    all: { run: 0, ride: 0, hiit: 0 },
  };
  const dailyActivity = stats.dailyActivity || [];
  const profileUrl =
    stats.athlete?.profileUrl ||
    (stats.athlete?.id ? `https://www.strava.com/athletes/${stats.athlete.id}` : null);

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-start px-6 pt-32 pb-20">
        <div className="max-w-2xl w-full">
          <div className="flex items-start justify-between gap-4 mb-2">
            <h1 className="text-sm font-normal leading-relaxed">Strava</h1>
            {profileUrl ? (
              <a
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-gray-400 hover:text-gray-600 underline decoration-gray-300 hover:decoration-gray-500 underline-offset-2 shrink-0 mt-0.5"
              >
                View profile
              </a>
            ) : null}
          </div>
          <p className="text-sm text-gray-500 mb-10 leading-relaxed">
            Exercise is a big part of my life. Most weeks I&apos;m either running, road / mountain
            biking, or doing CrossFit.
          </p>

          {!hasData ? (
            <div className="space-y-3">
              <p className="text-sm text-foreground">Stats haven&apos;t been synced yet.</p>
              <p className="text-sm text-gray-500 leading-relaxed">
                {stats.error
                  ? `Last sync error: ${stats.error}`
                  : 'Once an initial sync runs, year-to-date and recent runs will show up here.'}
              </p>
            </div>
          ) : (
            <>
              {dailyActivity.length > 0 ? (
                <section className="mb-12" aria-label="Activity heatmap">
                  <p className="text-[11px] uppercase tracking-wide text-gray-400 mb-4">
                    Last 12 months
                  </p>
                  <div className="border-t border-border pt-6">
                    <StravaHeatmap dailyActivity={dailyActivity} />
                  </div>
                </section>
              ) : null}

              <section className="mb-12" aria-label="Activity counts by type">
                <p className="text-[11px] uppercase tracking-wide text-gray-400 mb-4">
                  By type
                </p>
                <ul className="border-t border-border">
                  <TypeCountRow
                    label="Runs"
                    ytd={activityCounts.ytd?.run}
                    all={activityCounts.all?.run}
                  />
                  <TypeCountRow
                    label="Rides"
                    ytd={activityCounts.ytd?.ride}
                    all={activityCounts.all?.ride}
                  />
                  <TypeCountRow
                    label="HIIT (Crossfit)"
                    ytd={activityCounts.ytd?.hiit}
                    all={activityCounts.all?.hiit}
                  />
                </ul>
              </section>

              {featuredPersonalRecords.length > 0 ? (
                <section className="mb-12" aria-label="Running personal records">
                  <p className="text-[11px] uppercase tracking-wide text-gray-400 mb-4">
                    Running PRs
                  </p>
                  <ul className="border-t border-border">
                    {featuredPersonalRecords.map((record) => {
                      const pace = formatPace(
                        record.distanceMeters,
                        record.movingTimeSeconds ?? record.elapsedTimeSeconds
                      );
                      return (
                        <li
                          key={`${record.name}-${record.activityId}`}
                          className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 py-4 border-b border-border"
                        >
                          <div className="min-w-0">
                            <p className="text-sm text-foreground">{record.name}</p>
                            <p className="text-xs text-gray-400 mt-1">
                              {formatDate(record.startDate)}
                              {pace ? ` · ${pace}` : ''}
                            </p>
                          </div>
                          <div className="text-sm text-gray-500 tabular-nums sm:text-right shrink-0">
                            {formatDuration(
                              record.movingTimeSeconds ?? record.elapsedTimeSeconds
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null}

              {activities.length > 0 ? (
                <section aria-label="Recent activities">
                  <p className="text-[11px] uppercase tracking-wide text-gray-400 mb-4">
                    Recent
                  </p>
                  <ul className="border-t border-border">
                    {activities.map((activity) => (
                      <li
                        key={activity.id}
                        className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 py-4 border-b border-border"
                      >
                        <div className="min-w-0">
                          <p className="text-sm text-foreground truncate">{activity.name}</p>
                          <p className="text-xs text-gray-400 mt-1">
                            {formatDate(activity.startDate)}
                            {activity.sportType || activity.type
                              ? ` · ${activity.sportType || activity.type}`
                              : ''}
                          </p>
                        </div>
                        <div className="text-sm text-gray-500 tabular-nums sm:text-right shrink-0">
                          {formatMiles(activity.distanceMeters)} mi
                          <span className="text-gray-300 mx-2">·</span>
                          {formatDuration(activity.movingTimeSeconds)}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <p className="text-xs text-gray-400 mt-10">
                Updated {formatDate(stats.syncedAt)}
                {' · '}
                <a
                  href="https://www.strava.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-gray-300 hover:decoration-gray-500 underline-offset-2"
                >
                  Data from Strava
                </a>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

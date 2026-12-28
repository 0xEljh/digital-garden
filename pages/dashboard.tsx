import type { GetServerSideProps } from "next";
import Link from "next/link";
import { useRouter } from "next/router";
import { join } from "node:path";
import { useState } from "react";
import { Recap } from "@/components/dashboard/recap";
import styles from "@/components/dashboard/recap.module.css";
import { readDashboard } from "@/lib/dashboard/read";
import type { Report } from "@/lib/dashboard/report";

type DashboardProps = { data: Report | null; sample: boolean };

export default function Dashboard({ data, sample }: DashboardProps) {
  const { asPath } = useRouter();
  const [reset, setReset] = useState(0);
  return (
    <main className={styles.recap}>
      <header className={styles.head}>
        <div>
          <h1>time accounting</h1>
          {data && <p>{data.range} UTC{sample && " · Sample data"}</p>}
        </div>
        {data && (
          <nav aria-label="Reporting period">
            {data.periods.map(p => (
              <Link key={p} href={`/dashboard?weeks=${p}`} aria-current={p === data.period ? "true" : undefined}
                scroll={false} onNavigate={() => { if (p === data.period) setReset(n => n + 1); }}>
                {p} {p === 1 ? "week" : "weeks"}
              </Link>
            ))}
          </nav>
        )}
      </header>
      {data
        ? <Recap key={`${asPath}-${data.range}-${data.series.length}-${reset}`} data={data} />
        : <p className={styles.empty}>No time reports available yet.</p>}
    </main>
  );
}

export const getServerSideProps: GetServerSideProps<DashboardProps> = async ({ query }) => {
  const sample = process.env.DASHBOARD_FIXTURE === "1";
  const dir = join(process.cwd(), sample ? "tests/fixtures/dashboard" : "data");
  const data = await readDashboard(dir, query.weeks);
  return { props: { data, sample } };
};

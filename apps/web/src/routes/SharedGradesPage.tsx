import { Button } from '@ufba-app/web-ui';
import { useParams } from 'react-router';
import { ApiError } from '../api/client';
import { useSharedGrades, type SharedGrades } from '../api/sharedGrades';
import { GradeCompare } from '../components/grade/GradeCompare';
import type { GradePlan } from '../components/grade/gradeModel';
import { useDocumentTitle } from '../lib/useDocumentTitle';

const TIME_ZONE = 'America/Bahia';

/** "16/12/2026, às 11:40" */
function formatSaved(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString('pt-BR', { timeZone: TIME_ZONE });
  const time = d.toLocaleTimeString('pt-BR', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' });
  return `${date}, às ${time}`;
}

/** "quinta, 18 de dezembro, às 14:20" */
function formatValidUntil(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString('pt-BR', { timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long' }).replace('-feira', '');
  const time = d.toLocaleTimeString('pt-BR', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' });
  return `${day}, às ${time}`;
}

const toPlans = (data: SharedGrades): GradePlan[] => data.plans.map((p) => ({ ...p, savedAt: formatSaved(p.savedAt) }));

function Message({ title, children, action }: { title: string; children: string; action?: React.ReactNode }) {
  return (
    <main className="grade-page grade-page--fit">
      <header className="grade-head">
        <h1>{title}</h1>
        <p className="grade-head__meta">{children}</p>
      </header>
      {action}
    </main>
  );
}

/** Skeleton com a forma da página: título, fileira de cartões e quadro do calendário. */
function Skeleton() {
  return (
    <main className="grade-page grade-page--fit" aria-busy="true" aria-label="Abrindo as grades">
      <header className="grade-head">
        <div className="web-sk web-sk--title skeleton skeleton--shimmer" />
      </header>
      <section className="grade-surface grade-col" aria-hidden="true">
        <div className="web-sk web-sk--card skeleton skeleton--shimmer web-sk-onwhite" />
        <div className="web-sk web-sk--card skeleton skeleton--shimmer web-sk-onwhite" style={{ flex: 1 }} />
      </section>
    </main>
  );
}

/** A página aberta pelo link assinado (`/g/<token>`): só leitura, sem login. Fora do painel e do `@panel` do Caddyfile. */
export function SharedGradesPage() {
  const { token = '' } = useParams();
  const query = useSharedGrades(token);
  useDocumentTitle('Suas grades');

  if (query.isPending) return <Skeleton />;
  if (query.isError) {
    const status = query.error instanceof ApiError ? query.error.status : 0;
    if (status === 404 || status === 410) {
      return (
        <Message title="Este link venceu ou não existe">
          Peça ao agente um novo link para ver suas grades.
        </Message>
      );
    }
    return (
      <Message title="Não deu para abrir as grades" action={<Button onPress={() => void query.refetch()}>Tentar de novo</Button>}>
        Verifique sua conexão e tente de novo.
      </Message>
    );
  }
  const data = query.data;
  if (data.plans.length === 0) return <Message title="Nenhuma grade salva">Peça ao agente para salvar uma grade e gere um novo link.</Message>;
  return <GradeCompare term={data.term} student={data.student} plans={toPlans(data)} linkValidUntil={formatValidUntil(data.validUntil)} />;
}

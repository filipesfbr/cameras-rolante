import type { Metadata } from 'next';
import { Fragment } from 'react';
import CamerasApp, { type PublicCamera } from '@/components/CamerasApp';
import { readConfig } from '@/lib/config';
import { parseShare, printLabel, sharePath } from '@/lib/link';
import { days, findFrame } from '@/lib/storage';
import s from './page.module.css';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** O que o link pede, resolvido aqui porque o navegador não conhece a R2_PUBLIC_URL. null = página normal. */
async function resolveLink({ searchParams }: Props) {
  const share = parseShare(await searchParams);
  const cam = share && (await readConfig()).cameras.find((c) => c.active && c.id === share.cam);
  if (!cam) return null;
  if (!share.print) return { cam, frame: null, day: null, gone: false };
  try {
    const frame = await findFrame(cam.id, share.print);
    // no dia mais recente a faixa fica no modo normal, que recebe prints novos
    const day = frame && frame.day !== (await days(cam.id)).at(-1) ? frame.day : null;
    return { cam, frame, day, gone: !frame };
  } catch (e) {
    console.error('[link]', e); // R2 fora do ar não derruba a página inicial
    return null;
  }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const link = await resolveLink(props);
  // canonical só na home (o metadata do layout raiz vale para /login e /admin também)
  const base: Metadata = { alternates: { canonical: '/' } };
  // sem print, não define openGraph: ele substituiria o do layout e a imagem padrão
  if (!link?.frame) return base;
  return {
    ...base,
    openGraph: {
      url: sharePath(link.cam.id, link.frame.id), // sem isto, um robô poderia seguir o canonical e mostrar a home
      title: `${link.cam.name}, ${printLabel(link.frame)}`,
      description: `${link.cam.location}, Rolante/RS. Câmeras dos rios ao vivo e com histórico.`,
      images: [link.frame.full],
    },
  };
}

export default async function Home(props: Props) {
  const [cfg, link] = await Promise.all([readConfig(), resolveLink(props)]);
  const active = cfg.cameras.filter((c) => c.active);
  const cameras: PublicCamera[] = active.map((c) => ({ id: c.id, name: c.name, location: c.location, streamUrl: c.streamUrl }));
  const sources = active.filter((c) => c.sourceUrl);

  return (
    <div className={s.root}>
      <CamerasApp cameras={cameras} historyBatch={cfg.historyBatch} notice={cfg.notice} link={link && { ...link, cam: link.cam.id }} />
      <footer className={s.footer}>
        <p>
          As imagens são exibidas através do portal{' '}
          <a href="https://alerta.rolante.ifrs.edu.br/niveis-rios-arroios" target="_blank" rel="noopener">
            alerta.rolante.ifrs.edu.br
          </a>
          {sources.length > 0 && ' e das páginas das câmeras: '}
          {sources.map((c, i) => (
            <Fragment key={c.id}>
              {i > 0 && (i === sources.length - 1 ? ' e ' : ', ')}
              <a href={c.sourceUrl} target="_blank" rel="noopener">
                {c.name}
              </a>
            </Fragment>
          ))}
          .
        </p>
        <p>Este site não é responsável pelo conteúdo, disponibilidade ou propriedade das câmeras.</p>
        <p>O horário dos prints é o de Brasília e pode diferir do relógio impresso na imagem da câmera.</p>
      </footer>
    </div>
  );
}

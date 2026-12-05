import type { APIRoute, GetStaticPaths } from 'astro';
import { PATH, PERSON, PULLS, STOPS, TOOLS, WORKS } from '../data/journey';
import { featured, projects } from '../data/selected-work';

const link = (label: string, href: string) => `[${label}](${href})`;
const bullets = (items: string[]) => items.map(item => `- ${item}`).join('\n');

const profile = [
  PERSON.role, PERSON.city,
  [link(PERSON.email, `mailto:${PERSON.email}`), ...PERSON.links.map(l => link(l.label, l.href))].join(' · '),
].join('\n\n');

const selected = [featured, ...projects].map(project => [
  `### ${project.name}`, project.field, project.description, link(project.link, project.href),
].join('\n\n')).join('\n\n');

const story = [
  '## Experience',
  bullets(PATH.map(role => `${role.org} — ${role.role} (${role.when}${role.now ? ' to present' : ''})`)),
  '## Field notes',
  ...STOPS.map(stop => [
    `### ${stop.title}`, [stop.when, stop.role].filter(Boolean).join(' · '),
    ...stop.body, bullets((stop.facts ?? []).map(([label, value]) => `${label}: ${value}`)),
    bullets((stop.links ?? []).map(l => link(l.label, l.href))),
  ].filter(Boolean).join('\n\n')),
  '## Client projects',
  ...WORKS.map(work => [
    `### ${work.name}`, [work.year, work.kind, work.where].filter(Boolean).join(' · '),
    work.what, work.href && link('Project website', work.href),
  ].filter(Boolean).join('\n\n')),
  '## Software tools',
  ...TOOLS.map(tool => [
    `### ${tool.name}`, tool.line, tool.body, tool.stack,
    bullets(tool.facts.map(([label, value]) => `${label}: ${value}`)),
    link('Source repository', tool.href), tool.site && link('Website', tool.site),
  ].filter(Boolean).join('\n\n')),
  '## Interests',
  ...PULLS.map(([name, description]) => `**${name}** — ${description}`),
].join('\n\n');

const game = [
  'Drive across the island in chronological order. Each destination opens a field note.',
  ...STOPS.map((stop, index) => `${index + 1}. **${stop.place}** — ${stop.blurb}`),
].join('\n\n');
const classic = 'The original page draws a box around “thinking out of the” and places “BOX” outside it.';
const documents = {
  portfolio: [`# ${PERSON.name}`, profile, '## Selected work', selected, story, '## Game', game, '## Classic', classic],
  'selected-work/index': [`# Selected work by ${PERSON.name}`, profile, '## Projects', selected],
  'story/index': [`# ${PERSON.name} — Story`, profile, story],
  game: [`# ${PERSON.name} — Game`, game, link('Play the island', '/#play')],
  'classic/index': [`# ${PERSON.name} — Classic`, classic, link('View the original design', '/classic/')],
};

export const getStaticPaths: GetStaticPaths = () =>
  Object.entries(documents).map(([document, sections]) => ({
    params: { document },
    props: { content: [...sections, link('Portfolio index for agents', '/llms.txt')].join('\n\n') + '\n' },
  }));

export const GET: APIRoute = ({ props }) =>
  new Response(props.content, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });

import { useState } from 'react';
import { EntryEditor } from './entry';
import type { Draft } from './draft';

export function Review({ drafts, day, cancel }: { drafts:Draft[]; day:string; cancel:()=>void }) {
  const [index, setIndex] = useState(0);
  const draft = drafts[index]!;
  const next = index + 1 < drafts.length ? () => setIndex(index + 1) : undefined;
  return <EntryEditor key={index} draft={draft} day={day} meal={draft.meal ?? 'breakfast'}
    step={drafts.length > 1 ? 'Alimento ' + (index + 1) + ' de ' + drafts.length : undefined}
    next={next} cancel={cancel} />;
}

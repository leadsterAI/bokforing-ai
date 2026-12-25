/**
 * bokföring.ai: the run's own waiting shape while the run's layout
 * (runs/[id]/layout.tsx) reads the run on the server. A segment's loading
 * covers what is below its layout, never the layout's own read, so without
 * this the Löner list's shape (salary/loading.tsx) stood there on a move to
 * a run.
 */
export { default } from './[id]/loading'

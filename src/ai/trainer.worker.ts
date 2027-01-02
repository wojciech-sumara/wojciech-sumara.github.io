import type { Lang } from '../content/types';
import { trainingSession } from './training';

/**
 * Trains the mini model of the AI page away from the page (a Web Worker), so the page stays smooth while it learns.
 * It answers a { lang, seed } message with the start, the progress and finally the learned weights (src/ai/chat.ts).
 */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ lang: Lang; seed: number }>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = ({ data }) => {
  const session = trainingSession(data.lang, data.seed);
  scope.postMessage(session.start);
  const loop = () => {
    scope.postMessage(session.tick(40));
    if (!session.finished) {
      setTimeout(loop, 0);
      return;
    }
    const done = session.result();
    const { emb, w1, b1, w2, b2 } = done.weights;
    scope.postMessage(done, [emb.buffer, w1.buffer, b1.buffer, w2.buffer, b2.buffer]);
  };
  loop();
};

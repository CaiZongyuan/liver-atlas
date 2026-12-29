import { evaluatePlan, makeGrid } from "./plan-engine.js";

let grid;
self.onmessage = ({ data }) => {
  const { token, spec } = data;
  try {
    if (data.grid) {
      grid = makeGrid(data.grid);
      return;
    }
    const start = performance.now();
    const result = evaluatePlan(spec, grid);
    self.postMessage({ token, result, ms: performance.now() - start }, [
      result.flags.buffer,
      result.map.buffer,
    ]);
  } catch (error) {
    self.postMessage({ token, error: error.message });
  }
};

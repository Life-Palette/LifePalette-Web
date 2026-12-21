import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "vite";

test("detail carousel holds while a control is hovered or its menu or description is open", async () => {
  const component = "@/components/media/media-player";
  const boundary = "@/components/common/error-boundary";
  const bundle = await build({
    build: {
      lib: {
        entry: fileURLToPath(
          new URL("../src/components/media/media-carousel.tsx", import.meta.url)
        ),
        formats: ["cjs"],
      },
      rolldownOptions: {
        external: [
          "react",
          "react/jsx-runtime",
          "@eosjs/ui",
          component,
          boundary,
        ],
      },
      write: false,
    },
    configFile: false,
    logLevel: "silent",
    resolve: {
      alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) },
    },
  });
  const { code } = bundle[0].output.find((chunk) => chunk.type === "chunk");
  const calls = [];
  const listeners = new Map();
  const effects = [];
  const menu = new Set();
  const video = { ended: false, error: null, paused: false };
  let onMenuMutation;
  let progress;
  let now = 0;
  let nextTimerId = 0;
  const timers = new Map();
  const clock = {
    advance(ms) {
      now += ms;
      for (const [id, timer] of timers) {
        if (timer.deadline <= now) {
          timers.delete(id);
          timer.callback();
        }
      }
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    now: () => now,
    setTimeout(callback, ms) {
      nextTimerId += 1;
      timers.set(nextTimerId, { callback, deadline: now + ms });
      return nextTimerId;
    },
  };
  class MockControl {
    closest() {
      return this;
    }
  }
  const control = new MockControl();
  const carousel = {
    addEventListener: (type, listener) => listeners.set(type, listener),
    children: {
      item: () => ({
        contains: (node) => node === control,
        querySelector: (selector) => {
          if (selector === "video") {
            return video;
          }
          return menu.has(control) ? control : null;
        },
      }),
    },
    next: () => calls.push("next"),
    pauseSlideProgress: () => calls.push("pause"),
    removeEventListener: (type) => listeners.delete(type),
    resumeSlideProgress: () => calls.push("resume"),
    startSlideProgress: (opts) => {
      progress = opts;
      calls.push("start");
    },
    stopSlideProgress: () => undefined,
    updateProgress: (value) => calls.push(value),
  };
  const jsx = (type, props) => {
    if (type === "eos-carousel") {
      props.ref.current = carousel;
    }
    return { props, type };
  };
  const player = () => undefined;
  const deps = {
    "@eosjs/ui": { registerComponents: () => undefined },
    [boundary]: () => undefined,
    [component]: player,
    react: {
      useCallback: (callback) => callback,
      useEffect: (effect) => effects.push(effect),
      useImperativeHandle: () => undefined,
      useMemo: (callback) => callback(),
      useRef: (initial) => ({ current: initial }),
      useState: (initial) => [initial, () => undefined],
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
  };
  function createObserver(callback) {
    onMenuMutation = callback;
    return { disconnect: () => undefined, observe: () => undefined };
  }
  const setup = new Function(
    "require",
    "module",
    "exports",
    "Element",
    "MutationObserver",
    "performance",
    "setTimeout",
    "clearTimeout",
    code
  );
  const compiled = { exports: {} };
  setup(
    (name) => deps[name],
    compiled,
    compiled.exports,
    MockControl,
    createObserver,
    clock,
    clock.setTimeout,
    clock.clearTimeout
  );
  const Carousel = compiled.exports.default ?? compiled.exports;
  const ui = Carousel({
    images: [
      { sec_uid: "live", type: "image/jpeg", videoSrc: "live.mp4" },
      { sec_uid: "still", type: "image/jpeg" },
    ],
  }).props.children.props;
  const dispose = effects.map((effect) => effect());
  ui["onslide-active"]({ detail: { index: 0 } });
  listeners.get("pointerover")({ pointerType: "mouse", target: control });

  const liveSlide = ui.children[0].props.children.props;
  liveSlide.onImageLoad?.();
  assert.deepEqual(
    calls,
    [],
    "the Live Photo cover must not start a still timer"
  );
  liveSlide.onDurationChange(2.4);
  assert.equal(progress.duration, 4400);
  assert.deepEqual(calls, ["start", "pause"]);

  menu.add(control);
  onMenuMutation();
  listeners.get("pointerout")({ pointerType: "mouse", relatedTarget: null });
  assert.deepEqual(calls, ["start", "pause"]);

  liveSlide.onMarkerDetailsOpenChange(true);
  menu.delete(control);
  onMenuMutation();
  assert.deepEqual(calls, ["start", "pause"]);
  liveSlide.onMarkerDetailsOpenChange(false);
  assert.deepEqual(calls, ["start", "pause", "resume"]);
  // The duration-based deadline arrives, but buffering delayed actual playback.
  progress.onComplete();
  assert.deepEqual(calls, ["start", "pause", "resume"]);
  video.ended = true;
  liveSlide.onEnded();
  assert.equal(progress.duration, 4400);
  assert.deepEqual(calls, ["start", "pause", "resume", 100]);
  clock.advance(400);
  listeners.get("pointerover")({ pointerType: "mouse", target: control });
  clock.advance(2000);
  assert.deepEqual(calls, ["start", "pause", "resume", 100]);
  listeners.get("pointerout")({ pointerType: "mouse", relatedTarget: null });
  clock.advance(1599);
  assert.deepEqual(calls, ["start", "pause", "resume", 100]);
  clock.advance(1);
  assert.deepEqual(calls, ["start", "pause", "resume", 100, "next"]);

  const previousRun = progress;
  ui.onchange({ detail: { currentIndex: 1 } });
  ui["onslide-active"]({ detail: { index: 1 } });
  ui.children[1].props.children.props.onImageLoad();
  assert.equal(progress.duration, 3000);
  ui.onchange({ detail: { currentIndex: 0 } });
  ui["onslide-active"]({ detail: { index: 0 } });
  assert.equal(progress.duration, 4400);
  previousRun.onComplete();
  assert.equal(calls.filter((event) => event === "next").length, 1);
  for (const cleanup of dispose) {
    cleanup();
  }
  assert.equal(listeners.size, 0);
});

import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const bundle = await build({
  configFile: false,
  logLevel: "silent",
  build: {
    lib: {
      entry: fileURLToPath(
        new URL("../src/components/media/image-preview.tsx", import.meta.url)
      ),
      formats: ["cjs"],
    },
    rolldownOptions: {
      external: [
        "react",
        "react/jsx-runtime",
        "live-photo",
        "@/hooks/use-image-viewer",
      ],
    },
    write: false,
  },
});
const compiledCode = bundle[0].output.find(
  (item) => item.type === "chunk"
).code;

function setup() {
  let options;
  let live;
  let destroyed = 0;
  let requestedIndex = 0;
  const frames = [];
  const picture = { naturalWidth: 1200 };
  const styles = new Map();
  const poster = {
    style: {
      removeProperty: (key) => styles.delete(key),
      setProperty: (key, value) => styles.set(key, value),
    },
  };
  const container = {
    contains: (element) => element === picture,
    dataset: {},
    isConnected: true,
    parentElement: { querySelector: () => poster },
  };
  class FakeLivePhotoViewer {
    constructor(config) {
      this.config = config;
      live = config;
    }
    destroy() {
      if (this.config === live) {
        destroyed += 1;
      }
    }
  }
  const modules = {
    react: {
      useCallback: (callback) => callback,
      useEffect: () => undefined,
      useMemo: (make) => make(),
      useRef: (current) => ({ current }),
    },
    "live-photo": { LivePhotoViewer: FakeLivePhotoViewer },
    "@/hooks/use-image-viewer": {
      useImageViewer: (configured) => {
        options = configured;
        return {};
      },
    },
  };
  const compiled = { exports: {} };
  const load = new Function(
    "require",
    "module",
    "exports",
    "document",
    "CSS",
    "requestAnimationFrame",
    compiledCode
  );
  load(
    (name) => modules[name],
    compiled,
    compiled.exports,
    {
      querySelector: (selector) => {
        requestedIndex = Number(selector.split("-").at(-1));
        return container;
      },
    },
    { escape: (value) => value },
    (callback) => frames.push(callback)
  );
  (compiled.exports.default ?? compiled.exports)({
    images: [],
    initialIndex: 0,
    isOpen: true,
  });
  const flush = () => {
    for (const callback of frames.splice(0)) {
      callback();
    }
  };
  return {
    container,
    get destroyed() {
      return destroyed;
    },
    flush,
    get live() {
      return live;
    },
    get requestedIndex() {
      return requestedIndex;
    },
    open: (type) =>
      options.onImageLoad({ type, src: "still", videoSrc: "clip" }, 2),
    picture,
    slide: () => options.onIndexChange(),
    styles,
  };
}

test("a Live Photo hides the lower poster only when its own still loads", () => {
  const view = setup();
  view.open("live-photo");
  view.flush();
  assert.equal(view.requestedIndex, 2);
  assert.equal(view.styles.has("visibility"), false);
  view.live.onPhotoLoad({}, { naturalWidth: 1200 });
  assert.equal(view.styles.has("visibility"), false);
  view.live.onPhotoLoad({}, view.picture);
  assert.equal(view.styles.get("visibility"), "hidden");
  view.slide();
  assert.equal(view.styles.has("visibility"), false);
  assert.equal(view.destroyed, 1);
});

test("photo errors preserve the fallback and ordinary images are unchanged", () => {
  const view = setup();
  view.open("image");
  view.flush();
  assert.equal(view.live, undefined);
  view.open("live-photo");
  view.flush();
  view.live.onPhotoLoad({}, view.picture);
  view.live.onError({ type: "PHOTO_LOAD_ERROR" });
  assert.equal(view.styles.has("visibility"), false);
});

test("the Live Photo still and video follow the responsive photo frame", () => {
  const view = setup();
  view.open("live-photo");
  view.flush();
  assert.equal(view.live.width, "100%");
  assert.equal(view.live.height, "100%");
  assert.equal(view.live.imageCustomization.styles.objectFit, "contain");
  assert.equal(view.live.videoCustomization.styles.objectFit, "contain");
});

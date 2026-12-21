import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const components = [
  "./live-photo-player",
  "./image-marker-overlay",
  "./optimized-image",
];
const bundle = await build({
  build: {
    lib: {
      entry: fileURLToPath(
        new URL("../src/components/media/media-player.tsx", import.meta.url)
      ),
      formats: ["cjs"],
    },
    rolldownOptions: {
      external: ["react", "react/jsx-runtime", "lucide-react", ...components],
    },
    write: false,
  },
  configFile: false,
  logLevel: "silent",
  resolve: {
    alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) },
  },
});
const source = bundle[0].output.find((item) => item.type === "chunk").code;

function find(node, type) {
  if (Array.isArray(node)) {
    return node.map((child) => find(child, type)).find(Boolean);
  }
  if (!node || typeof node !== "object") {
    return;
  }
  return node.type === type ? node : find(node.props?.children, type);
}

test("renders Live Photo markers on the decoded still only while its slide is active", () => {
  const values = [];
  let cursor = 0;
  const live = () => undefined;
  const markers = () => undefined;
  const jsx = (type, props) => ({ props, type });
  const deps = {
    "./live-photo-player": live,
    "./image-marker-overlay": markers,
    "./optimized-image": () => undefined,
    "lucide-react": {},
    react: {
      useCallback: (callback) => callback,
      useEffect: () => undefined,
      useRef: (initial) => ({ current: initial }),
      useState: (initial) => {
        const index = cursor;
        cursor += 1;
        if (!(index in values)) {
          values[index] = initial;
        }
        return [
          values[index],
          (next) => {
            values[index] = next;
          },
        ];
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
  };
  const makePlayer = new Function("require", "module", "exports", source);
  const compiled = { exports: {} };
  makePlayer((name) => deps[name], compiled, compiled.exports);
  const Player = compiled.exports.default ?? compiled.exports;
  const photo = {
    imageMarkers: [{ id: "pin", label: "Trail", x: 0.25, y: 0.5 }],
    sec_uid: "live",
    type: "image/jpeg",
    url: "https://example.test/cover.jpg",
    videoSrc: "https://example.test/motion.mp4",
  };
  const render = (isActive) => {
    cursor = 0;
    return Player({ isActive, media: photo });
  };

  const firstRender = render(true);
  assert.equal(find(firstRender, markers), undefined);
  const onDimensions = find(firstRender, live)?.props.onImageDimensions;
  assert.equal(typeof onDimensions, "function");
  onDimensions(0, 0);
  assert.equal(find(render(true), markers), undefined);
  onDimensions(1200, 800);
  const overlay = find(render(true), markers);
  assert.deepEqual(overlay?.props.markers, photo.imageMarkers);
  assert.equal(overlay?.props.ratio, 1.5);
  assert.equal(find(render(false), markers), undefined);
});

test("Live Photo controls keep their clicks out of the parent preview", async () => {
  const result = await build({
    build: {
      lib: {
        entry: fileURLToPath(
          new URL(
            "../src/components/media/live-photo-player.tsx",
            import.meta.url
          )
        ),
        formats: ["cjs"],
      },
      rolldownOptions: {
        external: ["react", "react/jsx-runtime", "live-photo"],
      },
      write: false,
    },
    configFile: false,
    logLevel: "silent",
  });
  const playerCode = result[0].output.find(
    (item) => item.type === "chunk"
  ).code;
  class MockElement {
    constructor(parent = null, control = false) {
      this.parent = parent;
      this.control = control;
      this.listeners = new Map();
    }
    addEventListener(type, fn) {
      this.listeners.set(type, fn);
    }
    removeEventListener(type, fn) {
      assert.equal(this.listeners.get(type), fn);
      this.listeners.delete(type);
    }
    closest(selector) {
      assert.equal(selector, '.live-photo-badge, [role="menu"]');
      return this.control ? this : (this.parent?.closest(selector) ?? null);
    }
    click() {
      let stopped = false;
      const event = {
        stopPropagation() {
          stopped = true;
        },
        target: this,
      };
      for (let node = this; node && !stopped; node = node.parent) {
        node.listeners.get("click")?.(event);
      }
    }
  }

  const slide = new MockElement();
  const container = new MockElement(slide);
  const badge = new MockElement(container, true);
  const menu = new MockElement(container, true);
  const menuItem = new MockElement(menu);
  const icon = new MockElement(badge);
  const photo = new MockElement(container);
  let previewCount = 0;
  let controlCount = 0;
  let destroyed = false;
  let cleanup;
  slide.addEventListener("click", () => {
    previewCount += 1;
  });
  badge.addEventListener("click", () => {
    controlCount += 1;
  });
  menuItem.addEventListener("click", () => {
    controlCount += 1;
  });
  const deps = {
    "live-photo": {
      LivePhotoViewer: function Viewer() {
        return {
          destroy: () => {
            destroyed = true;
          },
        };
      },
    },
    react: {
      useEffect: (effect) => {
        cleanup = effect();
      },
      useRef: () => ({ current: container }),
    },
    "react/jsx-runtime": { jsx: () => null },
  };
  const makePlayer = new Function(
    "require",
    "module",
    "exports",
    "Element",
    playerCode
  );
  const compiled = { exports: {} };
  makePlayer((name) => deps[name], compiled, compiled.exports, MockElement);
  const Player = compiled.exports.default ?? compiled.exports;
  Player({ image: { url: "cover.jpg", videoSrc: "live.mp4" } });

  icon.click();
  menuItem.click();
  assert.equal(controlCount, 2);
  assert.equal(previewCount, 0);
  photo.click();
  assert.equal(previewCount, 1);

  cleanup();
  assert.equal(container.listeners.has("click"), false);
  assert.equal(destroyed, true);
});

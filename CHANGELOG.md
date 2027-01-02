# Changelog

## 1.2.5

### Patch Changes

- b46644f: Add compact interactive recorded travel routes and route badges using Dousen 0.2.0.

## 1.2.4

### Patch Changes

- 986b6c9: 修复实况照片大图预览时的画面重叠和尺寸偏差。

## 1.2.3

### Patch Changes

- 1d58f2c: Automatically report visits to the homepage and public photo detail pages to Hub.

## 1.2.2

### Patch Changes

- ee4f794: - 发布页仅支持点选或拖入图片和视频，添加入口明确标注支持的类型。
  - 缩略图和添加入口放不下时自动换行，支持跨行拖拽排序；视频缩略图的播放角标居中显示。
  - 话题详情中的普通视频，点静音只切换声音，不误开预览；打开大图预览时暂停底下的视频。

## 1.2.1

### Patch Changes

- b9fe168: 修复发布页、话题详情和大图预览中的几个问题：
  - 发布页：修复没有选图时上传区宽度异常，更新拾色 UI 组件至 0.1.1。
  - 实况照片：话题详情现在能显示图上标记；点实况角标或菜单不会误开大图。
  - 详情轮播：实况按视频时长加 2 秒切图，进度条不重跑；操作角标、标记或展开说明时暂停自动切换。
  - 照片信息：相机参数不再显示过长的小数，地图下方明确标注纬度和经度；不改原始 EXIF 或坐标。
  - 分享：详情只保留分享图标，点击复制话题链接，不跳转。
  - 大图预览：升级 ViewerPro 至 0.2.2，修复宽屏长列表右侧缩略图空白。

## 1.2.0

### Minor Changes

- 25b5616: Add photo annotations and photo-wall editing, reuse the media composer for publishing and editing, and add shareable topic pages. Improve image preview performance and update frontend dependencies.

## 1.1.5

### Patch Changes

- cc3d614: Preserve upload GPS coordinates and manual location changes across publishing and photo wall uploads, including asynchronous media selection.

## 1.1.4

### Patch Changes

- 24219ef: Add the missing image compression dependency required by the uploader.

## 1.1.3

### Patch Changes

- bb1c922: Improve feed and media loading performance with smaller initial pages, responsive image variants, and early API/CDN connections.

## 1.1.2

### Patch Changes

- 6ae0e6b: Fix changelog detail pages by fetching entries through the version-specific API route.

## 1.1.1

### Patch Changes

- a7667d5: Update local development ports and map service defaults.

## 1.1.0

### Minor Changes

- 1fba2ce: 将个人足迹、分享地图、海报导出、上传选址和图片详情地图统一接入独立地图服务，支持分环境配置。

## 1.0.1

### Patch Changes

- 1343fb9: Publish the frontend container and deploy it only after a Changesets release.

## ...main

### 🚀 Features

- LifePalette Web - Nuxt 4 Rewrite ([d3ab568](https://undefined/Life-Palette/LifePalette-Web/commit/d3ab568))
- 更新环境配置，调整API和WebSocket地址注释 ([c1c2a67](https://undefined/Life-Palette/LifePalette-Web/commit/c1c2a67))
- 新增照片墙功能，支持文件可见性管理和删除操作 ([633fab3](https://undefined/Life-Palette/LifePalette-Web/commit/633fab3))
- 新增照片墙图片上传功能，支持批量上传、拖拽上传和可见性设置 ([2c7cb31](https://undefined/Life-Palette/LifePalette-Web/commit/2c7cb31))
- 重构地图照片标记系统，优化性能和内存管理 ([dd064e2](https://undefined/Life-Palette/LifePalette-Web/commit/dd064e2))

### ❤️ Contributors

- IceyWu ([@Life-Palette](https://github.com/Life-Palette))

## ...main

### 🚀 Features

- LifePalette Web - Nuxt 4 Rewrite ([d3ab568](https://undefined/Life-Palette/LifePalette-Web/commit/d3ab568))
- 更新环境配置，调整API和WebSocket地址注释 ([c1c2a67](https://undefined/Life-Palette/LifePalette-Web/commit/c1c2a67))
- 新增照片墙功能，支持文件可见性管理和删除操作 ([633fab3](https://undefined/Life-Palette/LifePalette-Web/commit/633fab3))
- 新增照片墙图片上传功能，支持批量上传、拖拽上传和可见性设置 ([2c7cb31](https://undefined/Life-Palette/LifePalette-Web/commit/2c7cb31))
- 重构地图照片标记系统，优化性能和内存管理 ([dd064e2](https://undefined/Life-Palette/LifePalette-Web/commit/dd064e2))

### ❤️ Contributors

- IceyWu ([@Life-Palette](https://github.com/Life-Palette))

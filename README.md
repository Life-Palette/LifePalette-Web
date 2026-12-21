<div align="center">

<img src="./public/logo.jpg" alt="拾色 Life 标志" width="96" height="96">

# LifePalette 拾色

**以色彩为笔，以轨迹为墨。**

[![Web：lpalette.cn](https://img.shields.io/badge/Web-lpalette.cn-536574?style=flat-square)](https://lpalette.cn/)
[![手机 H5：h5.lpalette.cn](https://img.shields.io/badge/H5-h5.lpalette.cn-647F73?style=flat-square)](https://h5.lpalette.cn/)
![微信小程序：拾色Life](https://img.shields.io/badge/WeChat-%E6%8B%BE%E8%89%B2Life-4B8065?style=flat-square)

**小程序入口：** 打开微信，搜索 **拾色Life**。

简体中文 · [English](./README_EN.md)

</div>

## 关于拾色

拾色用照片、颜色和地点记录日常。可以把一次散步的照片留在照片墙，也可以为一段旅程写一篇话题。想回看时，不必记住拍摄日期：从一种颜色出发，或到地图上找那个地方。

## 主要功能

| 功能           | 可以做什么                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------- |
| **颜色画廊**   | 从照片提取主色调，用颜色轮盘查看分布，按颜色浏览照片。                                         |
| **照片墙**     | 批量上传照片，逐张调整可见性和地理位置，或在图片上加文字标记。                                 |
| **话题动态**   | 用富文本或 Markdown 组织图文，加入视频和标签。公开话题有独立分享链接，也支持评论、赞赏和收藏。 |
| **足迹地图**   | 把有定位的照片放回地图，查看聚合足迹和行程路线，按需导出足迹海报。                             |
| **媒体预览**   | 查看图片元数据和 EXIF，播放 Live Photo，放大照片时查看图上标记。                               |
| **个人与创作** | 自定义个人空间，查看记录统计，切换明暗主题；编辑时可用 AI 续写或润色。                         |

## 本地开发

本仓库维护 **桌面 Web**。手机 H5 和微信小程序的源码位于 [Life-Palette/weapp](https://github.com/Life-Palette/weapp)。

使用 Node.js 24 和 [package.json](./package.json) 指定的 pnpm 版本：

```bash
git clone https://github.com/Life-Palette/LifePalette-Web.git
cd LifePalette-Web
pnpm install --frozen-lockfile
pnpm dev
```

默认打开 [localhost:9531](http://localhost:9531/)。要连本地后端和地图，在仓库根目录创建 `.env.development.local`：

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:9530/api/v1
VITE_MAP_BASE_URL=http://localhost:9533
```

分别启动 [Server](https://github.com/Life-Palette/server) 和 [Maps](https://github.com/Life-Palette/map) 的本地服务。改完环境变量后重启 Web，其他变量见 [配置示例](./.env.example)。

| 命令                                                        | 用途                         |
| ----------------------------------------------------------- | ---------------------------- |
| `pnpm lint`                                                 | 检查代码规范                 |
| `pnpm lint:fix`                                             | 应用可自动修复的规则         |
| `pnpm exec tsc --noEmit`                                    | 检查 TypeScript 类型         |
| `node --experimental-strip-types --test scripts/test-*.mjs` | 运行上传、定位和标记回归测试 |
| `pnpm build` / `pnpm preview`                               | 构建和预览生产包             |

## 代码从哪里看

- `src/routes`、`src/pages`：路由与页面，包括话题详情和发布编辑。
- `src/components`、`src/hooks`：媒体预览、照片墙、地图嵌入及交互逻辑。
- `src/services`、`src/config`：API、上传和环境配置。
- `scripts`：本地回归测试。

**技术栈：** React、TypeScript、Vite；TanStack Router、Query、Form 与 Virtual；Tailwind CSS、Radix UI；富文本由 Plate 和 Slate 提供。媒体界面使用 [EOS](https://github.com/IceyWu/eos) 和 [LifePalette UI](https://github.com/Life-Palette/packages)。

[更新日志](./CHANGELOG.md) · [发布记录](https://github.com/Life-Palette/LifePalette-Web/releases) · [旧版 Vue 源码](https://github.com/Life-Palette/LifePalette-Web/tree/vue)

MIT License

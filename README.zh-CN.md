# <img src="examples/foldot.svg" width="40" height="40" alt=""> Foldot SDK

**Unfold your ideas.** The open-source canvas you can build on.

[英文 API 文档](README.md) · [画板](https://github.com/pinraft/pinraft) · [产品路线与开源边界](https://github.com/pinraft/pinraft/blob/main/docs/roadmap.zh-CN.md)

Foldot Canvas 自用的 React 编辑器。它支持本机编辑、自定义组件、属性面板、命令、导出和多人协作。完整自托管所需的基础 SDK 继续以 MIT 开源。

## 运行示例

在本仓库使用 Node.js 22.18+ 或 24。

~~~sh
npm ci
npm test
npm run demo
~~~

打开 demo/index.html。选中左侧 Flow prototype，点卡片上的 Done，再点 Undo。打开 Data 查看宿主和画布共享的字段。刷新会重置示例。

![任务卡片与 React 宿主](docs/workspace.png)

## 接入 React

运行 `npm run build` 和 `npm pack ./dist`。将生成的 tgz 文件复制到已有的 React 18.3.1 或 19 应用目录，运行 `npm install ./pinraft-react-VERSION.tgz`，将 VERSION 换成实际版本。构建工具需要支持 CSS 导入。无需依赖 npm 公共发布。

~~~tsx
import { Foldot } from '@pinraft/react'
import '@pinraft/react/styles.css'

export default function App() {
  return <div style={{height: '100dvh'}}><Foldot /></div>
}
~~~

main 中 Foldot 和 Pinraft 指向同一组件，FoldotProps 和 PinraftProps 也兼容。使用 [alpha.79 附件](https://github.com/pinraft/pinraft-sdk/releases/tag/v0.1.0-alpha.79)时请改用 `import { Pinraft as Foldot } from '@pinraft/react'`。旧版不能读取带有画框颜色模式的文件。

[组件示例](examples/extension.tsx)展示如何定义字段、校验、渲染、属性编辑和命令。[宿主示例](examples/workspace.tsx)展示画布与外部控件联动。仅注册可信代码。数据遵循 `pinraft.board/1`，接入协作请使用配套的[服务端](https://github.com/pinraft/pinraft-server)。

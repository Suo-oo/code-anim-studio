# code-anim-studio · Suoul 动画制作流程 Skill

一套给 AI 用的 **纯代码短视频动画** 整集制作流程（Canvas 动画 + Playwright 渲染 + BGM 卡点），来自抖音 / 视频号账号 **Suoul**（知识点 → 治愈感悟路线）几十集作品的实战复盘。

它把“每集都在重复踩的坑”变成了流程闸门和自动检查：

- **11 步闸门流程**：选题 → 事实核查 → 分镜逻辑审 → BGM 实测 → 样片 → 搭建 → 自动检查 → 渲染 → 观众评审 → 交付 → 文档
- **渲染前自动检查** `check.js`：字幕时长 / 字速 / 英文、开场大字、结尾、字压字、字压画面、出安全区、静止段、过曝……1–3 分钟出结果
- **成片逐帧检查** `motion_check.py`：灰帧、黑帧、白闪过长、静止段、跳变
- **BGM 实测** `bgm_analyze.py`：拍长、段落边界、强拍候选 + 节拍器试听文件
- **工程模板 + 一键建集 + 并行渲染 + 音效合成与混音**
- **Suoul 账号档案**：字幕、大字、转场、配乐、交付的全部规则

## 一句话安装

把下面这句话发给你的 AI（Claude Code、Claude 桌面版 / Cowork 等支持 Skill 的 AI 都可以）：

```
帮我安装这个 skill：https://github.com/Suo-oo/code-anim-studio
```

### 给 AI 看的安装步骤

> 如果你是正在帮用户安装的 AI，请按用户使用的环境选一种：

1. **Claude Code（命令行 / IDE）**：把仓库克隆到用户的 skills 目录，仓库根目录就是 skill 目录（`SKILL.md` 在根目录）：
   ```bash
   git clone https://github.com/Suo-oo/code-anim-studio ~/.claude/skills/code-anim-studio
   ```
   只想在某个工程里用：克隆到该工程的 `.claude/skills/code-anim-studio`。
2. **Claude 网页版 / 桌面版 / Cowork**：从 [Releases](https://github.com/Suo-oo/code-anim-studio/releases/latest) 下载 `code-anim-studio.skill`（就是 zip 包），在「自定义 → 技能（Customize → Skills）」里点「+ → 创建技能 → 上传技能」上传，并确认开关已打开。需要先开启「代码执行和文件创建」。
3. **其他支持 `SKILL.md` 的 AI 工具**：把整个仓库放进它的 skills 目录即可。

装好后对 AI 说“用 code-anim-studio 做一集动画”就会按这套流程走。

## 运行环境

- Node.js + Playwright（Chromium）、ffmpeg
- Python 3：numpy、scipy、librosa、soundfile
- 水印字体 Cormorant Garamond（开源）第一次建集时自动下载
- 中文字体：Noto Sans CJK SC（系统黑体）；可选手写体放在 `~/.anim_fonts`

## 目录

```
SKILL.md                 流程总览（AI 先读这个）
profiles/suoul.md        Suoul 账号档案（规则唯一来源）
profiles/suoul.json      自动检查参数
profiles/_template.md    做自己同类账号时的档案模板
references/              检查表、BGM 方法、踩坑目录、评审提示词、返工复盘
scripts/                 new_episode / serve / bgm_analyze / check / render / render_all / motion_check / covers / stage
template/                Canvas 工程模板（lib / base / kit / guard / 水印）+ 音效库
```

## 作者

抖音 / 视频号：Suoul

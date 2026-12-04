---
name: code-anim-studio
description: Suoul 路线（知识点 → 治愈感悟）纯代码短视频动画的整集制作流程：选题→事实核查→分镜逻辑审→BGM 实测→样片→搭建→自动检查→渲染→观众评审→交付。做 Suoul 账号或同类“知识 + 治愈”动画短视频时使用。
---

# 代码动画制作室

一集 = 一个目录：`web/`（Canvas 工程）+ `bgm.wav` + `sfx.py` → `成片.mp4` + 两张封面 + 发布文案 + `_传输/`。
这份流程来自 Suoul 账号 40+ 集的返工复盘（`references/lessons.md`）：**每个闸门拦住的，都是以前真实付过的返工成本。**

## 0. 先读账号档案

- 默认档案：`profiles/suoul.md`（Suoul 账号，知识 → 治愈路线，几十集验证过的规则）+ `profiles/suoul.json`（自动检查参数）。
  - 如果当前项目里有同名的项目规则文档（如 `00_项目规则_Suoul.md`），以项目文档为准，它更新得更勤。
- 用这套流程做你自己的同类账号：按 `profiles/_template.md` 填一份自己的档案，之后只读那一份。
- 新规则、新教训写回账号档案；通用的工具 / 渲染 / 交付问题记进 `references/pitfalls.md`。

## 1. 准备工作台

```bash
cp -r <本 skill 目录> ~/studio          # skill 目录可能只读，复制一份可写的
S=~/studio/scripts
bash $S/new_episode.sh ~/ep30 "标题" suoul   # 建集：模板 + 进度.md（闸门清单）
cp <歌>.wav ~/ep30/bgm.wav
```
- 字体：系统自带 Noto Sans CJK；手写体（霞鹜文楷、龙藏体）放在 `~/.anim_fonts`（`npm pack lxgw-wenkai-webfont @fontsource/long-cang` 解压进去），`new_episode.sh` 会自动链接。
- 依赖：node + playwright（容器预装）、ffmpeg、python3（numpy/scipy/librosa/soundfile）。

## 2. 闸门流程（每过一关在 `进度.md` 打勾 + 一句结论）

| 关 | 做什么 | 工具 / 细则 |
|---|---|---|
| G0 选题 | 钩子句、结尾正向词、物→人转折点、视觉奇观、2D/3D | `references/checklists.md` |
| G1 事实 | 每个说法有出处；数字只定义一次 | 脚注 + 文案“参考” |
| G2 分镜文字稿 | 逐镜头：时间(小节)/画面/字幕/读数/音效/转场 → **逻辑审**（因果、方向、数量、连续性、肢体、矛盾） | 可让评审子 agent 先审文字稿 |
| G3 BGM | 情绪曲线对得上；实测网格 → `ep_config.js` | `python3 $S/bgm_analyze.py bgm.wav --dur 55`；`references/bgm.md` |
| G4 样片 | 新方向 / 新画风 / 新元素 / 新 BGM：先出 1–3 个定帧给用户看 | `node $S/render.js <url> st/a "3,12.5,39.1" 0 0 stills` |
| G5 搭建 | 写 `web/ep.js`；主体和标签 `keepOut()` 登记 | 见下方“ep.js 约定” |
| G6 自动检查 | 0 FAIL 才能渲；WARN 逐条确认 | `node $S/check.js <url> --profile check_profile.json`（3D 重场景加 `--step .25`） |
| G7 渲染自查 | 整片 + 帧数/音频/响度/运动检查 + 联系表 | `bash $S/render_all.sh ~/ep30 8830`；局部重渲 `ONLY="2 5"` |
| G8 观众评审 | R1 → 改 → R2 ≥ 7.5 | `references/review_prompt.md` |
| G9 交付 | 封面、文案、分块传输、md5 核对、旧版挪文件夹 | `node $S/covers.js <url> .`；`python3 $S/stage.py 成片.mp4 _传输` |
| G10 文档 | 项目文档：交付、出处、结构、评审、经验；新规则回写账号档案 | |

规则：
- **越早越便宜**。不要跳过 G2/G3/G4 直接写代码；方向级返工全部出在这三关被跳过。
- 评审抓到的问题，先问“它本该在哪一关被拦住”，补那一关的清单 / 脚本（`check.js` 的参数在账号的 `profiles/<账号>.json`），再改这一集。
- 用户说“等一等 / 先不做”时，停在当前关，把状态写进进度文档。

## 3. ep.js 约定（模板 `template/web/ep.js` 已按此写好）

- 加载顺序：`ep_config.js → lib.js → base.js → kit.js → wm/wm.js → ep.js → guard.js`。
  - `lib.js`：W/H、ctx、clamp/lerp/seg/E 缓动、glow、grain、vignette、B()/BAR()。
  - `base.js`：`cap`（字幕）、`big`（大字，金色【】）、`tag`、`label`、`callout`、`flash`、`fbm`、`mixC`。Bm(m) 小节网格。
  - `kit.js`：`KF/KFL/smoothKF` 关键帧、`kickAt` 重拍轻顶、`pill/tagPill/footnote2`（自动 keepOut）、`flashAt/dropFlash/softBeam`。
  - `guard.js`：给 check.js 登记文字框和 keepOut 区域，正式渲染时无副作用。
- **不要重新声明**上面已有的名字（同名 const 会整页白屏）。
- 结构：`T`（时间点全部由 `Bm()` 推）→ 场景函数 → `TXT`（字幕）/ `BIGS`（大字）→ `loadAll / renderFrame / renderCover` → `mainReady = true`。
- renderFrame 顺序：清屏 → 场景（离屏）→ kick 缩放贴图 → 转场闪 → 顶部压暗 → 字幕/大字 → vignette/grain → 片尾淡出 → `watermark()`。
- 屏幕上的每个数字在 ep.js 顶部常量里定义一次。
- 写代码前扫一遍 `references/pitfalls.md`。

## 4. 文件索引

- `profiles/suoul.md` / `suoul.json`：Suoul 规则 + 检查参数　`profiles/_template.md`：自己账号的档案模板
- `references/checklists.md`：G0–G10 检查表　`references/bgm.md`：选歌、实测、卡点、混音
- `references/pitfalls.md`：工程踩坑目录　`references/review_prompt.md`：观众评审提示词　`references/lessons.md`：返工根因复盘
- `scripts/`：new_episode.sh、serve.sh、bgm_analyze.py、check.js、render.js、render_all.sh、motion_check.py、covers.js、stage.py
- `template/`：web 工程模板、sfx.py、sfxlib.py

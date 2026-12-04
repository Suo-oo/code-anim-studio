#!/usr/bin/env bash
# 新建一集：new_episode.sh <集目录> "<标题>" [账号参数：suoul 或 /路径/<账号>.json]
# 生成：web/（ep_config.js、ep.js 骨架、公共库）、sfx.py、sfxlib.py、进度.md（阶段闸门清单）
set -e; HERE=$(cd "$(dirname "$0")/.." && pwd); D="$1"; TITLE="${2:-未命名}"; PROF="${3:-suoul}"
[ -e "$D/web/ep.js" ] && { echo "!! $D 已经有工程了，不覆盖"; exit 1; }
mkdir -p "$D"; cp -r "$HERE/template/web" "$D/web"; cp "$HERE/template/sfx.py" "$HERE/template/sfxlib.py" "$D/"
# 水印字体（Cormorant Garamond 600 斜体，OFL 开源字体，@fontsource/cormorant-garamond@5.3.0）：仓库里不放二进制，第一次用时下载
WF="$D/web/wm/cormorant-garamond-latin-600-italic.woff2"
if [ ! -s "$WF" ]; then
  curl -sfL -o "$WF" https://cdn.jsdelivr.net/npm/@fontsource/cormorant-garamond@5.3.0/files/cormorant-garamond-latin-600-italic.woff2 \
  || ( T=$(mktemp -d) && cd "$T" && npm pack @fontsource/cormorant-garamond@5.3.0 --silent >/dev/null && tar xzf fontsource-cormorant-garamond-5.3.0.tgz && cp package/files/cormorant-garamond-latin-600-italic.woff2 "$WF" ) \
  || echo "!! 水印字体下载失败：水印会用系统衬线体代替（不影响其他）"
  [ -s "$WF" ] && cp "$WF" "$HERE/template/web/wm/" 2>/dev/null || true
fi
sed -i "s/{{TITLE}}/$TITLE/; " "$D/web/ep.js"; sed -i "s/title: '本集标题'/title: '$TITLE'/" "$D/web/ep_config.js"
# 账号水印 / 检查参数
PJ="$HERE/profiles/$PROF.json"; [ -f "$PROF" ] && PJ="$PROF"   # 也可以直接给 json 路径
if [ -f "$PJ" ]; then cp "$PJ" "$D/check_profile.json"
  WM=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1])).get('wm','— Suoul'))" "$PJ"); sed -i "s/wm: '— Suoul'/wm: '$WM'/" "$D/web/ep_config.js"; fi
# 字体：有本地字体缓存就链接进来（霞鹜文楷 / 龙藏体等），没有就空的 fonts.css（系统黑体照常可用）
: > "$D/web/fonts.css"
FD="${FONTS_DIR:-$HOME/.anim_fonts}"; if [ -d "$FD" ]; then ln -s "$FD" "$D/web/fonts"; for c in $(cd "$FD" && find . -name "*.css" | grep -E "lxgwwenkai-regular.css|long-cang.*/index.css|package/index.css" | head -4); do echo "@import url('fonts/${c#./}');" >> "$D/web/fonts.css"; done; fi
cat > "$D/进度.md" <<MD
# $TITLE — 进度（每过一个闸门打勾，写一句结论）
- [ ] G0 选题定稿（钩子一句话 + 结尾正向词 + 为什么值得看）
- [ ] G1 事实核查：每个数字/说法有出处 → 左下角脚注 + 发布文案“参考”
- [ ] G2 分镜文字稿：逐镜头“画面/字幕/读数/音效/时间(小节)”；逻辑审（因果、方向、数量、道具顺序、隐喻方向）
- [ ] G3 BGM 实测：bgm_analyze.py → ep_config.js；从歌曲开头起；情绪对得上（drop 在哪、安静段在哪）
- [ ] G4 样片（新方向/新元素/新 BGM 必做）：10 秒关键镜头定帧给用户看风格
- [ ] G5 搭建：ep.js；主体 keepOut 登记
- [ ] G6 check.js 0 FAIL；WARN 逐条确认
- [ ] G7 全片渲染（render_all.sh）+ motion_check + 联系表自查
- [ ] G8 观众评审 R1 → 改 → R2（≥7.5）
- [ ] G9 交付：成片 / 两张封面 / 发布文案 / _传输（分块 + md5 + 工程源码.tar）
- [ ] G10 项目文档：进度 + 踩坑 + 新规则（新规则只写进账号档案）
MD
echo "已建好 $D  →  下一步：bgm_analyze.py $D/bgm.wav，把输出粘进 web/ep_config.js"

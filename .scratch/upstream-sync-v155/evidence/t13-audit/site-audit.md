# site-audit.md — ticket 13 八维自检（可测部分）

- 页面 × 主题 × 视口 = 11 × 2 × 3 = 66 组合
- **HARD 0 / SOFT 8**

## 分类计数

| kind | HARD | SOFT |
|---|---|---|
| cmd-preview | 0 | 1 |
| css-token | 0 | 1 |
| drawer-vertical | 0 | 2 |
| focus-visible | 0 | 1 |
| log-contrast | 0 | 2 |
| send-solid | 0 | 1 |

## contrast<4.5 按签名聚合（全部 66 组合去重后）

| 次数 | 页面数 | 签名（ratio tag class 文本）|
|---|---|---|

## touch<44 按签名聚合

| 次数 | 签名 |
|---|---|

## clipped 按签名聚合

| 次数 | 签名 |
|---|---|

## HARD 明细

（无）

## 已知装机坑回归 + 全局检查（逐条）

- [SOFT] cmd-preview: shows real [cmd]: [cmd] /data/llama-server --model Spark.gguf --
- [SOFT] drawer-vertical: #paramsCli flexDirection=column OK
- [SOFT] drawer-vertical: #engDrawer flexDirection=column OK
- [SOFT] log-contrast: #log fg=rgb(217, 227, 222) bg=rgb(10, 13, 18)
- [SOFT] log-contrast: #log fg=rgb(217, 227, 222) bg=rgb(10, 13, 18)
- [SOFT] send-solid: bg=gradient:linear-gradient(rgb(47, 199, 1 color=rgb(6, 19, 13)
- [SOFT] focus-visible: no container :focus-visible rule
- [SOFT] css-token: tokens all defined (35 defs / 27 used)

## JS errors

（无）

# 贪吃蛇升级计划

## 素材清单

从 Agnes AI 生成了以下素材（图片 URL）：

| 素材 | URL | 用途 |
|------|-----|------|
| 完整蛇角色 | [link](https://platform-outputs.agnes-ai.space/images/t2i/37c9d421f27643ffa9e364d34604a138.png) | 替换蛇头 |
| 蛇头特写 | [link](https://platform-outputs.agnes-ai.space/images/t2i/b851933315b14b3aa551747b3f06a40f.png) | 替换蛇头 |
| 金色皇冠 | [link](https://platform-outputs.agnes-ai.space/images/t2i/d4f6454cabb742209e0eb0b9b7704f9d.png) | 替换皇冠绘制 |
| 彩色糖果球 | [link](https://platform-outputs.agnes-ai.space/images/t2i/fe9e5403e9024953afb19a24223269bd.png) | 替换苹果 |
| 岩石地面 | [link](https://platform-outputs.agnes-ai.space/images/t2i/0f91f4c0d1794ce6ac2da6c2dada023f.png) | 替换背景 |
| Power-up 图标 | [link](https://platform-outputs.agnes-ai.space/images/t2i/7d0b05af943b4d8ab63d23057ccc2846.png) | 道具图标 |
| UI 元素集合 | [link](https://platform-outputs.agnes-ai.space/images/t2i/782823d0706d4d0e800af7d286ca6250.png) | UI 装饰 |

## 使用方法

1. 运行 `download-assets.sh` 下载所有素材
2. 将素材复制到对应目录
3. 修改 `js/snake/index.js` 中的 `IMAGE_PATHS` 映射
4. 修改 `js/snake/food.js` 中的 render 函数使用糖果球图片
5. 修改 `js/main.js` 的 drawBackground 使用岩石地面

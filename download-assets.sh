#!/bin/bash
# 下载 Agnes AI 生成的贪吃蛇游戏素材到项目目录

BASE_URL="https://platform-outputs.agnes-ai.space/images/t2i"
IMAGES_DIR="D:/project/snake/images"

echo "正在下载贪吃蛇游戏素材..."

# 1. 完整蛇角色全身图
curl -L -o "${IMAGES_DIR}/snake/head_crown_full.png" \
  "${BASE_URL}/37c9d421f27643ffa9e364d34604a138.png" && echo "✓ 蛇角色全身图"

# 2. 彩色糖果球（替换苹果）
curl -L -o "${IMAGES_DIR}/food/colorful_balls.png" \
  "${BASE_URL}/fe9e5403e9024953afb19a24223269bd.png" && echo "✓ 彩色糖果球"

# 3. 岩石地面纹理
curl -L -o "${IMAGES_DIR}/bg_rocky.png" \
  "${BASE_URL}/0f91f4c0d1794ce6ac2da6c2dada023f.png" && echo "✓ 岩石地面"

# 4. Power-up 图标（加速、强力）
curl -L -o "${IMAGES_DIR}/ui/powerups.png" \
  "${BASE_URL}/7d0b05af943b4d8ab63d23057ccc2846.png" && echo "✓ Power-up 图标"

# 5. UI 元素集合
curl -L -o "${IMAGES_DIR}/ui/game_ui.png" \
  "${BASE_URL}/782823d0706d4d0e800af7d286ca6250.png" && echo "✓ UI 元素集合"

# 6. 金色皇冠
curl -L -o "${IMAGES_DIR}/snake/crown_gold.png" \
  "${BASE_URL}/d4f6454cabb742209e0eb0b9b7704f9d.png" && echo "✓ 金色皇冠"

# 7. 蛇头特写
curl -L -o "${IMAGES_DIR}/snake/head_crown_closeup.png" \
  "${BASE_URL}/b851933315b14b3aa551747b3f06a40f.png" && echo "✓ 蛇头特写"

echo ""
echo "素材下载完成！共 7 张图片。"
echo "请将它们复制到项目目录后修改 JavaScript 代码引用这些图片。"

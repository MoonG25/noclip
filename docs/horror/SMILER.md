# NOCLIP · 허물 얼굴 원화

내장 이미지 생성 도구 `image_gen`으로 만든 가상 인물입니다. 원본의 해상도와 구도를 유지하고 JPEG로 변환해 [얼굴 텍스처](../../assets/horror/smiler-skin.jpg)로 사용했습니다. 크기는 1254×1254픽셀, 254KiB입니다.

[머리 모델](../../src/horror/creatures/smilerHead.js)은 이마에서 턱까지의 단면을 연결해 만들었습니다. 코와 눈두덩, 입술의 높낮이에 따라 손전등 빛이 달라지며, 두 입꼬리의 움직임은 비대칭입니다. 눈가가 따라 움직이지 않게 미소와 턱의 움직임을 따로 제어합니다. 텍스처를 불러오지 못하면 이전 모델이 대신 표시됩니다.

[게임 화면 비교](CREATURES.md) · [포획 순간의 근접 화면 **스포일러**](../../screenshots/horror/creatures/smiler-contact.jpg)

## 최종 생성 프롬프트

```text
Use case: photorealistic-natural. A single square realistic face texture source for an original psychological horror game. Make it feel like an unnerving lifelike forensic studio photograph. One fictional adult man, about 40 years old, has the exhausted gaunt face of an ordinary night security worker, short damp dark brown hair brushed back showing the hairline, thin sparse natural eyebrows, pronounced cheekbones, slight five o'clock shadow, pale desaturated waxy sallow skin, visible pores, faint blotches and thin lines, translucent mauve under-eye circles. Incredibly unsettling almost-human expression. He appears to be imitating the last smile he saw and has been holding it for hours. His realistic lips pull taut into a quiet strained almost polite asymmetrical smile with the viewer's right corner a little too high, just parted a little to show one narrow sliver of slightly uneven human upper incisors, corners deeply creased. Human mouth width, restrained. There is absolutely no joy in his eyes. His realistic dark brown irises stare directly through the lens, alert subtly too open with a little white below the iris and one eyelid a bit higher than the other. His cheeks and eyes are still and exhausted. Uncanny disconnection, deeply wrong without any fantasy elements.
Framing: front orthographic portrait for 3D face projection. Fully frontal straight level head, centre line through tip of nose. Symmetric flat perspective with long portrait lens, eyes at same height. Entire top of head and chin in frame, both ears visible, head fills most of square frame vertically. Seamless pure black background, black high-neck sweater fades into black below the chin. Soft even cool frontal diffuse scan lighting, detailed skin and hairline, sharp focus throughout, no hard shadows. Deep natural darks. No dramatic side lighting, smiley icon, grimace, wide grin, makeup, scars, blood, demon eyes, fangs, jaw distortion, illustration, hands, props, captions or text. No celebrity or known character.
```

# LiteRT.js ResNet18 데모

[LiteRT.js 공식 시작 가이드](https://developers.google.com/edge/litert/web/get_started)를 따라 브라우저에서 ResNet18 이미지 분류를 실행하는 예제입니다.

## 요구 사항

- Node.js 18+
- Chrome 또는 Edge 113+ (WebGPU 권장)
- GPU 또는 통합 그래픽

## 실행 방법

```bash
npm install
npm run dev
```

브라우저가 자동으로 열리며, 기본 강아지 이미지로 Top-5 ImageNet 분류 결과가 표시됩니다.

## 기능

- Hugging Face [`litert-community/resnet18`](https://huggingface.co/litert-community/resnet18) 모델 사용
- TensorFlow.js 전처리 + `@litertjs/tfjs-interop` 추론
- WebGPU / WASM(CPU) 백엔드 전환
- 이미지 업로드 후 실시간 분류

## 문제 해결

- **WebGPU 오류**: Chrome/Edge 최신 버전 사용, `chrome://gpu`에서 WebGPU 활성화 확인
- **모델 다운로드 실패**: `npm run download-model` 재실행
- **Operation Not Supported**: 가속기를 WASM(CPU)으로 변경

## 참고

- [LiteRT.js 문서](https://developers.google.com/edge/litert/web)
- [ResNet18 모델](https://huggingface.co/litert-community/resnet18)

# LiterRT — LiteRT 모델 플레이그라운드

[Hugging Face litert-community](https://huggingface.co/litert-community/collections) 컬렉션의 LiteRT / LiteRT-LM 모델을 브라우저에서 카테고리별로 골라 실행하는 데모입니다.

- **비전**: 이미지 분류·검출·분할 등 (`.tflite` + LiteRT.js)
- **채팅**: Web LLM (`-web` / `Web.litertlm` + LiteRT-LM)
- **오디오**: 파형 업로드 후 실험적 추론 (ASR 텍스트 디코딩은 제한적)

## 요구 사항

- Node.js 18+
- Chrome 또는 Edge 113+ (WebGPU 권장, LLM·가속에 필요)
- GPU 또는 통합 그래픽 권장

## 실행 방법

```bash
npm install
npm run dev
```

브라우저가 `http://localhost:5173/` 로 열립니다.

### Gated 모델 (로그인 필요)

`google/gemma-3n-*` 등 gated 모델은 HF 토큰이 필요합니다.

1. [토큰 발급](https://huggingface.co/settings/tokens) (Read)
2. 해당 모델 페이지에서 **Access** 동의
3. 프로젝트 루트 `.env`:

```env
HF_TOKEN=hf_xxxxxxxx
```

4. `npm run dev` **재시작** (토큰은 서버 기동 시 로드)

`.env.example`을 참고하세요. `.env`는 git에 올리지 않습니다.

## npm 스크립트

| 명령 | 설명 |
|------|------|
| `npm run dev` | Vite 개발 서버 |
| `npm run dev:refresh` | HF 컬렉션 카탈로그 강제 갱신 후 개발 서버 |
| `npm run fetch-catalog` | 캐시된 `public/catalog.json` 사용 (있으면 스킵) |
| `npm run fetch-catalog:force` | 컬렉션·아티팩트 전체 재조회 |
| `npm run fetch-catalog:meta` | gated/카테고리 메타만 빠르게 갱신 |
| `npm run build` | 샘플 모델·카탈로그 준비 후 `dist/` 빌드 |
| `npm run preview` | 빌드 결과 미리보기 |

## 기능 요약

- HF 컬렉션 기준 카탈로그 (`Vision`, `Audio`, `Web LLM`, `GenAI` 등)
- 카테고리·모델별 한국어 설명, 로그인(gated) 여부, 용량 표시
- 모델 다운로드: Vite 프록시 `/api/hf-resolve` (CORS 우회) → `public/models/` 캐시
- 비전: WebGPU / WASM 전환, 이미지 업로드 추론
- 채팅: Gemma 4 E2B/E4B 등 웹용 litertlm
- 오디오: wav/mp3 업로드 후 텐서 결과 (실험적)

카탈로그 소스는 `scripts/fetch-catalog.mjs`이며, 결과는 `public/catalog.json`에 저장됩니다.  
플랫폼 전용 컬렉션(Android/iOS/Desktop 등)은 제외하고 주제 컬렉션만 사용합니다.

## 프로젝트 구조 (주요)

```
src/
  main.js              # UI 오케스트레이션
  hf-catalog.js        # 카탈로그·실행 가능 여부
  task-registry.js     # 카테고리 / pipeline_tag
  explanations.js      # 한국어 설명
  model-store.js       # 다운로드·로컬 캐시
  tasks/               # vision / chat / audio
scripts/
  fetch-catalog.mjs    # HF 컬렉션 → catalog.json
public/
  catalog.json
  models/              # 다운로드 캐시 (gitignore)
```

## 배포

- Vercel: `vercel.json` (`dist/` 출력)
- GitHub Pages: `.github/workflows/deploy.yml`

정적 호스팅만으로는 `/api/hf-resolve` 프록시가 없으므로, 프로덕션에서 HF 직접 다운로드·게이트드 모델은 별도 백엔드/토큰 처리가 필요할 수 있습니다. 로컬은 `npm run dev` 또는 `npm run preview`를 사용하세요.

## 문제 해결

| 증상 | 조치 |
|------|------|
| WebGPU 오류 | Chrome/Edge 최신, `chrome://gpu`에서 WebGPU 확인. WASM으로 전환 |
| `다운로드 실패: 401` | gated → `.env`에 `HF_TOKEN`, 모델 Access 동의, 서버 재시작 |
| `PrefillDecode` / LLM 미지원 | 웹용은 Gemma 4 E2B·E4B·(동의된) 3n의 `-web`/`Web.litertlm`만 |
| 카탈로그가 비었거나 이상함 | `npm run fetch-catalog:force` |
| Operation Not Supported | 가속기를 WASM(CPU)으로 변경 |

## 참고

- [LiteRT.js](https://developers.google.com/edge/litert/web)
- [LiteRT-LM Web](https://developers.google.com/edge/litert-lm/js)
- [litert-community collections](https://huggingface.co/litert-community/collections)
- [Web LLM Models](https://huggingface.co/collections/litert-community/web-llm-models)

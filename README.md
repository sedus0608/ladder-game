# 🪜 사다리타기 게임 (Flask)

🔗 **배포 주소:** https://laddergame-bice.vercel.app

참여 인원·이름·결과 항목을 입력하면 무작위 사다리를 만들어 주는 웹 게임입니다.
결과 항목은 자유롭게 적을 수 있고, 그 위치는 서버가 무작위로 섞어 숨깁니다.
최종 결과가 나오면 **팝업창 + 팡파레 효과음 + 색종이/폭죽 애니메이션**이 함께 나타납니다.

## ✨ 주요 기능

| 기능 | 설명 |
|---|---|
| 인원 설정 | 2~12명, `−` / `+` 버튼 또는 직접 입력 |
| 이름 입력 | 인원수에 맞춰 이름 입력칸 자동 생성 |
| 결과 항목 설정 | 결과 이름과 개수를 자유롭게 추가 (예: 커피 쏘기 ×1, 청소 당번 ×2), 남는 칸 문구(기본 "꽝") 지정 |
| 사다리 생성 | Python(Flask)에서 무작위 가로줄 생성, 결과 위치 무작위 배치, 도착지 계산 |
| 사다리 타기 | 이름을 클릭하면 경로가 애니메이션으로 그려짐 / "전체 결과 보기" |
| 결과 팝업 | 개인 결과 또는 최종 결과를 팝업으로 표시 (도착 전까지 결과는 `?`로 가려짐) |
| 게임 연출 | 출렁이는 타이틀, 통통 튀는 버튼·이름표, 동물 캐릭터가 깡충깡충 사다리를 내려감, READY?/GO! 카운트다운, 가로줄이 뿅뿅 생기는 등장 효과, 화면 흔들림 |
| 효과음 | Web Audio API로 합성한 버튼음·카운트다운·드럼롤·이동음·팡파레 (음원 파일 불필요) |
| 축하 이미지 | 회전하는 빛 배경, 나팔 SVG, 색종이·폭죽 캔버스 애니메이션 |

## 📁 폴더 구조

```
ladder_game/
├── app.py                # Flask 서버 + 사다리 생성/경로 계산 로직
├── requirements.txt      # 의존성 (Flask)
├── vercel.json           # Vercel 배포 설정
├── templates/
│   └── index.html        # 메인 화면
├── static/
│   ├── css/style.css     # 스타일
│   └── js/
│       ├── main.js       # 입력/사다리 그리기/애니메이션/팝업
│       ├── sound.js      # 효과음·팡파레 합성
│       └── confetti.js   # 색종이·폭죽 효과
└── .vscode/
    └── launch.json       # VS Code에서 F5로 실행
```

## 🚀 VS Code에서 실행하기

1. VS Code에서 `ladder_game` 폴더를 엽니다.
2. 터미널(`Ctrl + ``)에서 가상환경을 만들고 Flask를 설치합니다.
   ```powershell
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   ```
3. 실행 방법 (둘 중 하나)
   - **F5** → "Flask: 사다리타기 실행" 선택 (Python 확장 필요)
   - 또는 터미널에서 `python app.py`
4. 브라우저에서 <http://127.0.0.1:5000> 접속

> 효과음은 브라우저 정책상 첫 클릭 이후에 재생됩니다. 화면의 "효과음 켜기"로 끌 수 있습니다.

## 🔌 API

`POST /api/ladder`

```json
{
  "names": ["철수", "영희", "민수", "지수"],
  "prizes": [{ "label": "커피 쏘기", "count": 1 }, { "label": "청소 당번", "count": 2 }],
  "filler": "꽝"
}
```

응답: 사다리 크기(`rows`, `cols`), 가로줄 목록(`rungs`), 참가자별 도착 결과·당첨 여부(`win`)·경로(`mapping`).

## ☁️ Vercel 배포

`vercel.json`이 포함되어 있어 GitHub 저장소를 Vercel에 연결하거나 아래 명령으로 배포할 수 있습니다.

```bash
npx vercel --prod
```

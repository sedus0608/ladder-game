"""
사다리타기 게임 - Flask 백엔드
- 사다리 구조(가로줄)를 Python 에서 무작위로 생성하고
- 각 참가자가 어떤 결과에 도착하는지 계산하여 JSON 으로 돌려줍니다.
"""
import random

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

MIN_PLAYERS = 2
MAX_PLAYERS = 12
ROWS = 14  # 사다리 세로 칸 수


def generate_rungs(n_cols: int, rows: int = ROWS) -> list[list[int]]:
    """가로줄 목록 [[row, col], ...] 생성.
    (row, col) 은 row 번째 줄에서 col 과 col+1 세로줄을 잇는 가로줄을 의미.
    같은 줄에서 가로줄이 서로 붙지 않도록 하고, 모든 칸 사이에 최소 1개는 존재하게 한다.
    """
    rungs: list[list[int]] = []
    for r in range(rows):
        c = 0
        while c < n_cols - 1:
            if random.random() < 0.42:
                rungs.append([r, c])
                c += 2  # 바로 옆 칸에는 가로줄을 두지 않음
            else:
                c += 1

    # 비어 있는 칸(가로줄이 하나도 없는 열 사이)이 있으면 보충
    for c in range(n_cols - 1):
        if not any(col == c for _, col in rungs):
            free_rows = [
                r for r in range(rows)
                if not any(rr == r and abs(cc - c) <= 1 for rr, cc in rungs)
            ]
            if free_rows:
                rungs.append([random.choice(free_rows), c])
    rungs.sort()
    return rungs


def trace_path(start: int, rungs: list[list[int]], rows: int = ROWS) -> tuple[int, list[list[int]]]:
    """start 열에서 출발해 도착 열과 경로(꺾이는 지점 목록)를 반환."""
    rung_set = {(r, c) for r, c in rungs}
    col = start
    path = [[-1, col]]  # [row, col], row=-1 은 맨 위
    for r in range(rows):
        if (r, col) in rung_set:  # 오른쪽으로 이동
            path.append([r, col])
            col += 1
            path.append([r, col])
        elif (r, col - 1) in rung_set:  # 왼쪽으로 이동
            path.append([r, col])
            col -= 1
            path.append([r, col])
    path.append([rows, col])  # 맨 아래
    return col, path


@app.route("/")
def index():
    return render_template("index.html", min_players=MIN_PLAYERS, max_players=MAX_PLAYERS)


@app.post("/api/ladder")
def create_ladder():
    data = request.get_json(silent=True) or {}
    names = [str(n).strip()[:12] for n in data.get("names", [])]
    filler = (str(data.get("filler", "")).strip() or "꽝")[:12]

    n = len(names)
    if not (MIN_PLAYERS <= n <= MAX_PLAYERS):
        return jsonify(error=f"참여 인원은 {MIN_PLAYERS}~{MAX_PLAYERS}명이어야 합니다."), 400
    if any(not x for x in names):
        return jsonify(error="이름을 모두 입력해 주세요."), 400

    if data.get("mode") == "list":
        # [모드 2] 결과를 인원수만큼 모두 직접 입력 → 당첨/꽝 구분 없음
        labels = [str(r).strip()[:12] for r in data.get("results", [])]
        if len(labels) != n:
            return jsonify(error="결과 칸 수가 참여 인원과 같아야 합니다."), 400
        if any(not x for x in labels):
            return jsonify(error="결과 칸을 모두 입력해 주세요."), 400
        slots = [(label, None) for label in labels]
    else:
        # [모드 1] 당첨 항목(이름+개수) + 남는 칸 문구(기본 '꽝')
        items = []
        for it in data.get("prizes", []):
            if not isinstance(it, dict):
                continue
            label = str(it.get("label", "")).strip()[:12]
            try:
                count = int(it.get("count", 1))
            except (TypeError, ValueError):
                count = 0
            if label and count > 0:
                items.append((label, count))
        total = sum(c for _, c in items)
        if not items:
            return jsonify(error="당첨 항목을 1개 이상 입력해 주세요."), 400
        if total > n:
            return jsonify(error=f"당첨 개수 합계({total})가 참여 인원({n})보다 많습니다."), 400
        slots = [(label, True) for label, c in items for _ in range(c)]
        slots += [(filler, False)] * (n - total)

    # 결과 위치는 무작위로 섞는다
    random.shuffle(slots)
    results = [label for label, _ in slots]

    rungs = generate_rungs(n)
    mapping = []
    for i, name in enumerate(names):
        end, path = trace_path(i, rungs)
        mapping.append({"start": i, "name": name, "end": end, "result": results[end],
                        "win": slots[end][1], "path": path})

    return jsonify(rows=ROWS, cols=n, rungs=rungs, names=names, results=results, mapping=mapping)


if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)

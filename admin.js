
const SUPABASE_URL = "https://chznhujgxqkfpcjirdun.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_cDOgsPzwpy66KamaTp37HQ_mqD4pfq3";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// 화면 요소
const loginSection = document.getElementById("loginSection");
const resultSection = document.getElementById("resultSection");
const loginForm = document.getElementById("adminLoginForm");
const passwordInput = document.getElementById("adminPassword");
const adminMessage = document.getElementById("adminMessage");

const voteSummary = document.getElementById("voteSummary");
const scoreInputList = document.getElementById("scoreInputList");
const scoreMessage = document.getElementById("scoreMessage");

const podiumList = document.getElementById("podiumList");
const rankingTableBody = document.getElementById("rankingTableBody");
const scoreBreakdown = document.getElementById("scoreBreakdown");

const saveScoresButton = document.getElementById("saveScoresButton");
const refreshButton = document.getElementById("refreshButton");

let adminPassword = null;
let currentData = null;

// 점수 기준
const VOTE_POINTS = {
  rank_1: 50,
  rank_2: 40,
  rank_3: 30,
  rank_4: 20,
  rank_5: 10
};

const SCREEN_POINTS = {
  1: 30,
  2: 25,
  3: 20,
  4: 15,
  5: 10,
  6: 5
};

const HANDICAP_POINTS = {
  1: 20,
  2: 16,
  3: 12,
  4: 8,
  5: 4,
  6: 0
};

// 관리자 로그인
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  adminPassword = passwordInput.value;

  if (!adminPassword) {
    adminMessage.textContent = "비밀번호를 입력해 주세요.";
    return;
  }

  await loadResults();
});

// 투표 및 성적 데이터 조회
async function loadResults() {
  refreshButton.disabled = true;
  adminMessage.textContent = "데이터를 불러오는 중...";

  try {
    const { data, error } = await supabaseClient.functions.invoke(
      "get-vote-results",
      {
        body: {
          password: adminPassword
        }
      }
    );

    if (error) throw error;

    if (!data || !data.success) {
      throw new Error(data?.error || "결과 조회 실패");
    }

    currentData = data;

    renderSummary(data);
    renderScoreInputs(data);
    renderRanking(data);

    loginSection.classList.add("hidden");
    resultSection.classList.remove("hidden");

    adminMessage.textContent = "";

  } catch (error) {
    console.error(error);

    adminMessage.textContent =
      "인증 실패 또는 데이터 조회 오류가 발생했습니다.";

    adminPassword = null;

  } finally {
    refreshButton.disabled = false;
  }
}

// 투표 현황 표시
function renderSummary(data) {
  const total = data.totalParticipants;
  const voted = data.totalVotes;
  const notVoted = total - voted;

  voteSummary.replaceChildren();

  const items = [
    ["전체 참가자", `${total}명`],
    ["투표 완료", `${voted}명`],
    ["미투표", `${notVoted}명`]
  ];

  items.forEach(([label, value]) => {
    const item = document.createElement("div");
    item.className = "rank-item";

    const title = document.createElement("strong");
    title.textContent = label;

    const result = document.createElement("span");
    result.textContent = value;

    item.append(title, result);
    voteSummary.appendChild(item);
  });
}

// 순위 선택 항목 생성
function createRankSelect(value = "") {
  const select = document.createElement("select");

  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = "순위 선택";

  select.appendChild(defaultOption);

  for (let i = 1; i <= 6; i++) {
    const option = document.createElement("option");
    option.value = String(i);
    option.textContent = `${i}위`;

    if (String(value) === String(i)) {
      option.selected = true;
    }

    select.appendChild(option);
  }

  return select;
}

// 성적 입력 화면 생성
function renderScoreInputs(data) {
  scoreInputList.replaceChildren();

  const savedScores = data.competitionScores || [];
  const savedMap = {};

  savedScores.forEach((score) => {
    savedMap[score.participant_id] = score;
  });

  const screenSelects = [];
  const handicapSelects = [];

  data.participants.forEach((person) => {
    const saved = savedMap[person.id] || {};

    const row = document.createElement("tr");

    const nameCell = document.createElement("td");
    nameCell.textContent = person.name;

    const screenCell = document.createElement("td");
    const screenSelect = createRankSelect(saved.screen_rank);
    screenSelect.dataset.participantId = person.id;
    screenCell.appendChild(screenSelect);

    const handicapCell = document.createElement("td");
    const handicapSelect = createRankSelect(saved.handicap_rank);
    handicapSelect.dataset.participantId = person.id;
    handicapCell.appendChild(handicapSelect);

    row.append(nameCell, screenCell, handicapCell);
    scoreInputList.appendChild(row);

    screenSelects.push(screenSelect);
    handicapSelects.push(handicapSelect);
  });

  screenSelects.forEach((select) => {
    select.addEventListener("change", () => {
      updateRankOptions(screenSelects);
    });
  });

  handicapSelects.forEach((select) => {
    select.addEventListener("change", () => {
      updateRankOptions(handicapSelects);
    });
  });

  updateRankOptions(screenSelects);
  updateRankOptions(handicapSelects);
}

// 이미 선택된 순위는 다른 선택창에서 비활성화
function updateRankOptions(selects) {
  const selectedValues = selects
    .map((select) => select.value)
    .filter(Boolean);

  selects.forEach((select) => {
    Array.from(select.options).forEach((option) => {
      if (!option.value) return;

      const duplicated =
        selectedValues.includes(option.value) &&
        select.value !== option.value;

      option.disabled = duplicated;
    });
  });
}

// 성적 저장
saveScoresButton.addEventListener("click", async () => {
  if (!currentData) return;

  const rows = Array.from(scoreInputList.querySelectorAll("tr"));

  const scores = rows.map((row) => {
    const selects = row.querySelectorAll("select");

    return {
      participant_id: Number(selects[0].dataset.participantId),
      screen_rank: Number(selects[0].value),
      handicap_rank: Number(selects[1].value)
    };
  });

  const incomplete = scores.some(
    (score) => !score.screen_rank || !score.handicap_rank
  );

  if (incomplete) {
    scoreMessage.textContent =
      "참가자 6명의 순위를 모두 입력해 주세요.";
    return;
  }

  const screenRanks = scores.map((s) => s.screen_rank);
  const handicapRanks = scores.map((s) => s.handicap_rank);

  if (
    new Set(screenRanks).size !== 6 ||
    new Set(handicapRanks).size !== 6
  ) {
    scoreMessage.textContent =
      "각 항목의 순위는 중복될 수 없습니다.";
    return;
  }

  if (!confirm("입력한 성적을 저장할까요?")) {
    return;
  }

  saveScoresButton.disabled = true;
  scoreMessage.textContent = "성적 저장 중...";

  try {
    const { data, error } = await supabaseClient.functions.invoke(
      "save-competition-scores",
      {
        body: {
          password: adminPassword,
          scores
        }
      }
    );

    if (error) throw error;

    if (!data || !data.success) {
      throw new Error(data?.error || "성적 저장 실패");
    }

    await loadResults();

    scoreMessage.textContent =
      "성적이 정상적으로 저장되었습니다.";

  } catch (error) {
    console.error(error);

    scoreMessage.textContent =
      error.message || "성적 저장 중 오류가 발생했습니다.";

  } finally {
    saveScoresButton.disabled = false;
  }
});

// 최종 순위 계산
function calculateRanking(data) {
  const participants = data.participants;
  const votes = data.votes;
  const competitionScores = data.competitionScores || [];

  const scoreMap = {};

  participants.forEach((person) => {
    scoreMap[person.id] = {
      id: person.id,
      name: person.name,
      voteTotal: 0,
      votePoints: 0,
      screenPoints: null,
      handicapPoints: null,
      totalPoints: 0
    };
  });

  // 참가자 투표 점수 합산
  votes.forEach((vote) => {
    Object.entries(VOTE_POINTS).forEach(([rank, points]) => {
      const participantId = vote[rank];
      const person = scoreMap[participantId];

      if (!person) return;

      person.voteTotal += points;
    });
  });

  // 참가자별 투표 평균을 50점 만점으로 환산
  participants.forEach((person) => {
    const result = scoreMap[person.id];

    const eligibleVotes = votes.filter(
      (vote) => vote.voter_id !== person.id
    ).length;

    result.votePoints = eligibleVotes > 0
      ? result.voteTotal / eligibleVotes
      : 0;
  });

  // 스크린골프 및 핸디캡 점수 반영
  competitionScores.forEach((score) => {
    const person = scoreMap[score.participant_id];

    if (!person) return;

    person.screenPoints =
      SCREEN_POINTS[score.screen_rank] ?? null;

    person.handicapPoints =
      HANDICAP_POINTS[score.handicap_rank] ?? null;
  });

  // 종합 점수 계산
  Object.values(scoreMap).forEach((person) => {
    person.totalPoints =
      person.votePoints +
      (person.screenPoints ?? 0) +
      (person.handicapPoints ?? 0);
  });

  // 종합 점수 높은 순 정렬
  return Object.values(scoreMap).sort((a, b) => {
    return (
      b.totalPoints - a.totalPoints ||
      b.votePoints - a.votePoints ||
      (b.screenPoints ?? -1) - (a.screenPoints ?? -1) ||
      a.id - b.id
    );
  });
}

// TOP 3 시상대 표시
function renderPodium(ranking) {
  podiumList.replaceChildren();

  const podiumOrder = [
    { index: 1, className: "second", medal: "🥈" },
    { index: 0, className: "first", medal: "🥇" },
    { index: 2, className: "third", medal: "🥉" }
  ];

  podiumOrder.forEach((item) => {
    const person = ranking[item.index];
    if (!person) return;

    const card = document.createElement("div");
    card.className = `podium-card ${item.className}`;

    const medal = document.createElement("div");
    medal.className = "podium-medal";
    medal.textContent = item.medal;

    const rank = document.createElement("div");
    rank.className = "podium-rank";
    rank.textContent = `${item.index + 1}위`;

    const name = document.createElement("div");
    name.className = "podium-name";
    name.textContent = person.name;

    const score = document.createElement("div");
    score.className = "podium-score";
    score.textContent = person.totalPoints.toFixed(1);

    const unit = document.createElement("small");
    unit.textContent = "점";
    score.appendChild(unit);

    card.append(medal, rank, name, score);
    podiumList.appendChild(card);
  });
}

// 전체 순위표 표시
function renderRankingTable(ranking) {
  rankingTableBody.replaceChildren();

  ranking.forEach((person, index) => {
    const row = document.createElement("tr");

    if (index === 0) {
      row.className = "top-rank";
    }

    const values = [
      `${index + 1}위`,
      person.name,
      `${person.votePoints.toFixed(1)}점`,
      person.screenPoints === null
        ? "미입력"
        : `${person.screenPoints}점`,
      person.handicapPoints === null
        ? "미입력"
        : `${person.handicapPoints}점`,
      `${person.totalPoints.toFixed(1)}점`
    ];

    values.forEach((value, cellIndex) => {
      const cell = document.createElement("td");
      cell.textContent = value;

      if (cellIndex === 1) {
        cell.className = "name-cell";
      }

      if (cellIndex === 5) {
        cell.className = "total-cell";
      }

      row.appendChild(cell);
    });

    rankingTableBody.appendChild(row);
  });
}

// 점수 구성 막대그래프
function renderScoreBreakdown(ranking) {
  scoreBreakdown.replaceChildren();

  ranking.forEach((person) => {
    const card = document.createElement("div");
    card.className = "score-person";

    const header = document.createElement("div");
    header.className = "score-person-header";

    const name = document.createElement("div");
    name.className = "score-person-name";
    name.textContent = person.name;

    const total = document.createElement("div");
    total.className = "score-person-total";
    total.textContent = `${person.totalPoints.toFixed(1)}점`;

    header.append(name, total);

    const bars = document.createElement("div");
    bars.className = "score-bars";

    const items = [
      {
        label: "참가자 투표",
        value: person.votePoints,
        max: 50,
        className: "vote"
      },
      {
        label: "스크린골프",
        value: person.screenPoints ?? 0,
        max: 30,
        className: "screen"
      },
      {
        label: "핸디캡",
        value: person.handicapPoints ?? 0,
        max: 20,
        className: "handicap"
      }
    ];

    items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "score-bar-row";

      const label = document.createElement("div");
      label.className = "score-bar-label";
      label.textContent = item.label;

      const track = document.createElement("div");
      track.className = "score-bar-track";

      const fill = document.createElement("div");
      fill.className = `score-bar-fill ${item.className}`;

      const percentage = Math.max(
        0,
        Math.min(100, (item.value / item.max) * 100)
      );

      fill.style.width = `${percentage}%`;
      track.appendChild(fill);

      const value = document.createElement("div");
      value.className = "score-bar-value";

      const isMissing =
        (item.className === "screen" && person.screenPoints === null) ||
        (item.className === "handicap" && person.handicapPoints === null);

      value.textContent = isMissing
        ? "미입력"
        : `${item.value.toFixed(1)}점`;

      row.append(label, track, value);
      bars.appendChild(row);
    });

    card.append(header, bars);
    scoreBreakdown.appendChild(card);
  });
}

// 팀 편성 화면 렌더링
function renderTeamMatchup(ranking) {
  const teamMatchup = document.getElementById("teamMatchup");

  if (!teamMatchup) return;

  // 최종 순위 기준 팀 편성
  const teamA = [ranking[0], ranking[1], ranking[5]];
  const teamB = [ranking[2], ranking[3], ranking[4]];

  // 팀별 합산 점수
  const teamAScore = teamA.reduce(
    (sum, person) => sum + person.totalPoints,
    0
  );

  const teamBScore = teamB.reduce(
    (sum, person) => sum + person.totalPoints,
    0
  );

  // 점수 차이
  const difference = Math.abs(teamAScore - teamBScore);

  // 팀 카드 생성
  function createTeamCard(teamName, players, totalScore, teamClass) {
    return `
      <div class="team-card ${teamClass}">
        <div class="team-title">
          <h3>${teamName}</h3>
          <div class="team-total">
            합계 ${totalScore.toFixed(1)}점
          </div>
        </div>

        ${players.map((person, index) => `
          <div class="team-player">
            <div class="team-player-info">
              <span class="team-player-rank">
                ${ranking.indexOf(person) + 1}위
              </span>
              <span class="team-player-name">
                ${person.name}
              </span>
            </div>

            <span class="team-player-score">
              ${person.totalPoints.toFixed(1)}점
            </span>
          </div>
        `).join("")}
      </div>
    `;
  }

  teamMatchup.innerHTML = `
    ${createTeamCard("TEAM A", teamA, teamAScore, "team-a")}
    ${createTeamCard("TEAM B", teamB, teamBScore, "team-b")}

    <div class="team-difference">
      두 팀의 점수 차이 : ${difference.toFixed(1)}점
    </div>
  `;
}

// 최종 랭킹 화면 전체 렌더링
function renderRanking(data) {
  const ranking = calculateRanking(data);

  renderPodium(ranking);
  renderRankingTable(ranking);
  renderScoreBreakdown(ranking);
  renderTeamMatchup(ranking);
}

// 결과 새로고침
refreshButton.addEventListener("click", loadResults);

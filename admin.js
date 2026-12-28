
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
const resultList = document.getElementById("resultList");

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

  // 같은 항목에서 중복 순위 선택 방지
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

  // 모든 순위 입력 확인
  const incomplete = scores.some(
    (score) =>
      !score.screen_rank ||
      !score.handicap_rank
  );

  if (incomplete) {
    scoreMessage.textContent =
      "참가자 6명의 순위를 모두 입력해 주세요.";
    return;
  }

  // 중복 순위 확인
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

    scoreMessage.textContent = "성적이 정상적으로 저장되었습니다.";

    // 저장 후 최신 데이터 다시 조회
    await loadResults();

    scoreMessage.textContent = "성적이 정상적으로 저장되었습니다.";

  } catch (error) {
    console.error(error);

    scoreMessage.textContent =
      error.message || "성적 저장 중 오류가 발생했습니다.";

  } finally {
    saveScoresButton.disabled = false;
  }
});

// 최종 순위 계산
function renderRanking(data) {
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
      totalPoints: 0,
      firstVotes: 0
    };
  });

  // 참가자 투표 점수 합산
  votes.forEach((vote) => {
    Object.entries(VOTE_POINTS).forEach(([rank, points]) => {
      const participantId = vote[rank];
      const person = scoreMap[participantId];

      if (!person) return;

      person.voteTotal += points;

      if (rank === "rank_1") {
        person.firstVotes++;
      }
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
  const ranking = Object.values(scoreMap).sort((a, b) => {
    return (
      b.totalPoints - a.totalPoints ||
      b.votePoints - a.votePoints ||
      b.screenPoints - a.screenPoints ||
      a.id - b.id
    );
  });

  // 결과 화면 출력
  resultList.replaceChildren();

  ranking.forEach((person, index) => {
    const item = document.createElement("div");
    item.className = "rank-item";

    const rank = document.createElement("strong");
    rank.textContent = `${index + 1}위`;

    const name = document.createElement("span");
    name.textContent = person.name;

    const detail = document.createElement("span");

    const screenText = person.screenPoints === null
      ? "미입력"
      : `${person.screenPoints}점`;

    const handicapText = person.handicapPoints === null
      ? "미입력"
      : `${person.handicapPoints}점`;

    detail.textContent =
      `투표 ${person.votePoints.toFixed(1)}점 / ` +
      `스크린 ${screenText} / ` +
      `핸디캡 ${handicapText}`;

    const total = document.createElement("strong");
    total.textContent = `${person.totalPoints.toFixed(1)}점`;

    item.append(rank, name, detail, total);
    resultList.appendChild(item);
  });
}

// 결과 새로고침
refreshButton.addEventListener("click", loadResults);


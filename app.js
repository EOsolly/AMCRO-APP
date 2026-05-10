const authView = document.querySelector("#authView");
const dashboardView = document.querySelector("#dashboardView");
const sendCodeBtn = document.querySelector("#sendCodeBtn");
const codeArea = document.querySelector("#codeArea");
const checkModal = document.querySelector("#checkModal");
const checkForm = document.querySelector("#checkForm");
const checkModeLabel = document.querySelector("#checkModeLabel");
const checkSubmitBtn = document.querySelector("#checkSubmitBtn");
const costModal = document.querySelector("#costModal");
const cancelCostBtn = document.querySelector("#cancelCostBtn");
const confirmCostBtn = document.querySelector("#confirmCostBtn");
const timeChangeModal = document.querySelector("#timeChangeModal");
const cancelTimeChangeBtn = document.querySelector("#cancelTimeChangeBtn");
const confirmTimeChangeBtn = document.querySelector("#confirmTimeChangeBtn");
const authForm = document.querySelector("#authForm");
const authMessage = document.querySelector("#authMessage");
const patientId = document.querySelector("#patientId");
const phoneNumber = document.querySelector("#phoneNumber");
const smsCode = document.querySelector("#smsCode");
const lockBtn = document.querySelector("#lockBtn");
const doctorComment = document.querySelector("#doctorComment");
const doctorEditor = document.querySelector("#doctorEditor");
const commentInput = document.querySelector("#commentInput");
const saveCommentBtn = document.querySelector("#saveCommentBtn");
const staffModeBtn = document.querySelector("#staffModeBtn");
const staffAuth = document.querySelector("#staffAuth");
const staffCode = document.querySelector("#staffCode");
const staffUnlockBtn = document.querySelector("#staffUnlockBtn");
const staffMessage = document.querySelector("#staffMessage");
const sgrtConsentView = document.querySelector("#sgrtConsentView");
const preferredTimeView = document.querySelector("#preferredTimeView");
const checkStatusBadge = document.querySelector("#checkStatusBadge");
const checkEditStatus = document.querySelector("#checkEditStatus");
const editChecksBtn = document.querySelector("#editChecksBtn");

const demoPatient = {
  patientId: "2301847",
  phone: "010-1234-5678",
  code: "482913",
};

const staffPasscode = "2026";
const checkStorageKey = "asanRadiationRequiredChecks";
const checkResetVersion = 3;
const maxCheckEdits = 3;
const treatmentStarted = false;
let codeSent = false;
let isEditingChecks = false;
let pendingChecks = null;
let pendingNotice = null;

function setMessage(text, type = "") {
  authMessage.textContent = text;
  authMessage.className = `message ${type}`.trim();
}

function normalizePhone(value) {
  return value.replace(/\D/g, "");
}

function hasValidIdentity() {
  return (
    patientId.value.trim() === demoPatient.patientId &&
    normalizePhone(phoneNumber.value) === normalizePhone(demoPatient.phone)
  );
}

function getSavedChecks() {
  try {
    const checks = JSON.parse(localStorage.getItem(checkStorageKey));

    if (!checks) {
      return null;
    }

    const normalizedChecks = {
      editCount: 0,
      resetVersion: checkResetVersion,
      ...checks,
    };

    if (checks.resetVersion !== checkResetVersion) {
      normalizedChecks.editCount = 0;
      normalizedChecks.resetVersion = checkResetVersion;
      saveChecks(normalizedChecks);
    }

    return normalizedChecks;
  } catch {
    return null;
  }
}

function saveChecks(checks) {
  localStorage.setItem(checkStorageKey, JSON.stringify(checks));
}

function renderChecks() {
  const checks = getSavedChecks();
  sgrtConsentView.textContent = checks?.sgrtConsent ?? "-";
  preferredTimeView.textContent = checks?.preferredTime ?? "-";

  if (!checks) {
    checkStatusBadge.textContent = "미입력";
    checkEditStatus.textContent = "";
    editChecksBtn.hidden = true;
    return;
  }

  const remainingEdits = Math.max(maxCheckEdits - checks.editCount, 0);
  const canEdit = !treatmentStarted && remainingEdits > 0;

  checkStatusBadge.textContent = "저장됨";
  checkEditStatus.textContent = treatmentStarted
    ? "치료 시작 후에는 조사 내용을 수정할 수 없습니다."
    : `치료 시작 전까지 수정 가능하며, ${remainingEdits}회 남았습니다.`;
  checkEditStatus.classList.toggle("is-locked", !canEdit);
  editChecksBtn.hidden = false;
  editChecksBtn.disabled = !canEdit;
  editChecksBtn.textContent = canEdit ? "조사 내용 수정" : "수정 가능 횟수 없음";
}

function showDashboard() {
  renderChecks();
  authView.classList.remove("is-active");
  checkModal.hidden = true;
  dashboardView.classList.add("is-active");
}

function continueAfterAuth() {
  if (getSavedChecks()) {
    showDashboard();
    return;
  }

  openCheckModal({ mode: "initial" });
}

function fillCheckForm(checks) {
  checkForm.reset();

  if (!checks) {
    return;
  }

  const consentInput = checkForm.querySelector(`[name="sgrtConsent"][value="${checks.sgrtConsent}"]`);
  const timeInput = checkForm.querySelector(`[name="preferredTime"][value="${checks.preferredTime}"]`);

  if (consentInput) {
    consentInput.checked = true;
  }

  if (timeInput) {
    timeInput.checked = true;
  }
}

function openCheckModal({ mode }) {
  const checks = getSavedChecks();
  isEditingChecks = mode === "edit";
  pendingChecks = null;
  pendingNotice = null;
  fillCheckForm(isEditingChecks ? checks : null);
  checkModeLabel.textContent = isEditingChecks ? "수정" : "최초 1회";
  checkSubmitBtn.textContent = isEditingChecks ? "수정사항 저장" : "저장하고 내 정보 보기";
  checkModal.hidden = false;
}

function commitChecks(nextChecks) {
  const currentChecks = getSavedChecks();
  const hasChanges =
    currentChecks?.sgrtConsent !== nextChecks.sgrtConsent ||
    currentChecks?.preferredTime !== nextChecks.preferredTime;
  const nextEditCount = isEditingChecks && hasChanges ? (currentChecks?.editCount ?? 0) + 1 : currentChecks?.editCount ?? 0;

  saveChecks({
    ...nextChecks,
    editCount: nextEditCount,
    resetVersion: checkResetVersion,
  });

  isEditingChecks = false;
  pendingChecks = null;
  pendingNotice = null;
  costModal.hidden = true;
  timeChangeModal.hidden = true;
  showDashboard();
}

function showNextPendingNotice() {
  if (!pendingChecks) {
    return;
  }

  if (pendingNotice?.needsCostNotice) {
    pendingNotice.needsCostNotice = false;
    costModal.hidden = false;
    return;
  }

  if (pendingNotice?.needsTimeNotice) {
    pendingNotice.needsTimeNotice = false;
    timeChangeModal.hidden = false;
    return;
  }

  commitChecks(pendingChecks);
}

function showAuth() {
  dashboardView.classList.remove("is-active");
  authView.classList.add("is-active");
  smsCode.value = "";
  setMessage("개인정보 보호를 위해 다시 본인 확인이 필요합니다.", "success");
}

sendCodeBtn.addEventListener("click", () => {
  if (!hasValidIdentity()) {
    codeArea.hidden = true;
    codeSent = false;
    setMessage("환자번호와 휴대폰 번호가 등록 정보와 일치하지 않습니다.", "error");
    return;
  }

  codeSent = true;
  codeArea.hidden = false;
  setMessage("인증번호 문자가 발송되었습니다.", "success");
  smsCode.focus();
});

authForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!hasValidIdentity()) {
    setMessage("환자번호와 휴대폰 번호가 등록 정보와 일치하지 않습니다.", "error");
    return;
  }

  if (!codeSent && codeArea.hidden) {
    codeArea.hidden = false;
    setMessage("인증번호 482913을 입력한 뒤 다시 눌러주세요.", "success");
    smsCode.focus();
    return;
  }

  if (smsCode.value.trim() !== demoPatient.code) {
    setMessage("인증번호가 올바르지 않습니다.", "error");
    return;
  }

  setMessage("");
  continueAfterAuth();
});

checkForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(checkForm);
  const sgrtConsent = formData.get("sgrtConsent");
  const preferredTime = formData.get("preferredTime");

  if (!sgrtConsent || !preferredTime) {
    return;
  }

  const currentChecks = getSavedChecks();

  if (isEditingChecks) {
    const remainingEdits = maxCheckEdits - (currentChecks?.editCount ?? 0);

    if (treatmentStarted || remainingEdits <= 0) {
      renderChecks();
      checkModal.hidden = true;
      return;
    }
  }

  const nextChecks = { sgrtConsent, preferredTime };
  const needsCostNotice =
    isEditingChecks &&
    currentChecks?.sgrtConsent === "비동의" &&
    sgrtConsent === "동의";
  const needsTimeNotice =
    isEditingChecks &&
    currentChecks?.preferredTime !== preferredTime;

  if (needsCostNotice || needsTimeNotice) {
    pendingChecks = nextChecks;
    pendingNotice = { needsCostNotice, needsTimeNotice };
    showNextPendingNotice();
    return;
  }

  commitChecks(nextChecks);
});

editChecksBtn.addEventListener("click", () => {
  const checks = getSavedChecks();
  const remainingEdits = maxCheckEdits - (checks?.editCount ?? 0);

  if (!checks || treatmentStarted || remainingEdits <= 0) {
    renderChecks();
    return;
  }

  openCheckModal({ mode: "edit" });
});

cancelCostBtn.addEventListener("click", () => {
  pendingChecks = null;
  pendingNotice = null;
  costModal.hidden = true;
});

confirmCostBtn.addEventListener("click", () => {
  if (!pendingChecks) {
    costModal.hidden = true;
    return;
  }

  costModal.hidden = true;
  showNextPendingNotice();
});

cancelTimeChangeBtn.addEventListener("click", () => {
  pendingChecks = null;
  pendingNotice = null;
  timeChangeModal.hidden = true;
});

confirmTimeChangeBtn.addEventListener("click", () => {
  if (!pendingChecks) {
    timeChangeModal.hidden = true;
    return;
  }

  timeChangeModal.hidden = true;
  showNextPendingNotice();
});

lockBtn.addEventListener("click", showAuth);

staffModeBtn.addEventListener("click", () => {
  staffAuth.hidden = !staffAuth.hidden;
  if (!staffAuth.hidden) {
    staffCode.focus();
  }
});

staffUnlockBtn.addEventListener("click", () => {
  if (staffCode.value.trim() !== staffPasscode) {
    staffMessage.textContent = "의료진 확인번호가 올바르지 않습니다.";
    staffMessage.className = "message error";
    return;
  }

  staffAuth.hidden = true;
  doctorEditor.hidden = false;
  staffMessage.textContent = "";
  commentInput.focus();
});

saveCommentBtn.addEventListener("click", () => {
  const nextComment = commentInput.value.trim();

  if (!nextComment) {
    commentInput.focus();
    return;
  }

  doctorComment.textContent = nextComment;
  saveCommentBtn.textContent = "저장됨";
  setTimeout(() => {
    saveCommentBtn.textContent = "코멘트 저장";
    doctorEditor.hidden = true;
    staffAuth.hidden = false;
    staffCode.value = "";
    staffMessage.textContent = "코멘트가 저장되었습니다. 다시 수정하려면 확인번호를 입력해주세요.";
    staffMessage.className = "message success";
    staffCode.focus();
  }, 1200);
});

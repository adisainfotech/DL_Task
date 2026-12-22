const CLASS_NAMES = [
  "Airplane",
  "Automobile",
  "Bird",
  "Cat",
  "Deer",
  "Dog",
  "Frog",
  "Horse",
  "Ship",
  "Truck",
];
const HISTORY_KEY = "cifar10-ai-studio-history";
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png"]);

const imageInput = document.querySelector("#imageInput");
const dropzone = document.querySelector("#dropzone");
const uploadPreview = document.querySelector("#uploadPreview");
const previewImage = document.querySelector("#previewImage");
const fileName = document.querySelector("#fileName");
const removeImageButton = document.querySelector("#removeImage");
const predictButton = document.querySelector("#predictButton");
const resultEmpty = document.querySelector("#resultEmpty");
const resultContent = document.querySelector("#resultContent");
const loadingState = document.querySelector("#loadingState");
const probabilityList = document.querySelector("#probabilityList");
const historyList = document.querySelector("#historyList");
const clearHistoryButton = document.querySelector("#clearHistory");
const clearCurrentButton = document.querySelector("#clearCurrent");
const toast = document.querySelector("#toast");

let selectedFile = null;
let selectedPreviewUrl = null;
let toastTimeout = null;
let history = readHistory();

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("is-visible"), 3600);
}

function readHistory() {
  try {
    const stored = sessionStorage.getItem(HISTORY_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    showToast("Prediction history could not be read from this browser session.");
    return [];
  }
}

function saveHistory() {
  try {
    sessionStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    return true;
  } catch (error) {
    showToast("Browser storage is full. This prediction was not added to history.");
    return false;
  }
}

function setSelectedImage(file) {
  if (selectedPreviewUrl) URL.revokeObjectURL(selectedPreviewUrl);
  selectedFile = file;
  selectedPreviewUrl = URL.createObjectURL(file);
  previewImage.src = selectedPreviewUrl;
  fileName.textContent = file.name;
  uploadPreview.hidden = false;
  dropzone.hidden = true;
  predictButton.disabled = false;
  resetPredictionDisplay();
}

function resetPredictionDisplay() {
  resultEmpty.hidden = false;
  resultContent.hidden = true;
  loadingState.hidden = true;
  renderProbabilities(null);
}

function removeSelectedImage() {
  if (predictButton.classList.contains("is-loading")) return;
  if (selectedPreviewUrl) URL.revokeObjectURL(selectedPreviewUrl);
  selectedPreviewUrl = null;
  selectedFile = null;
  imageInput.value = "";
  previewImage.removeAttribute("src");
  uploadPreview.hidden = true;
  dropzone.hidden = false;
  predictButton.disabled = true;
  predictButton.classList.remove("is-loading");
  predictButton.querySelector(".button-label").textContent = "Predict image";
  resetPredictionDisplay();
}

function validateFile(file) {
  const extension = file.name.split(".").pop().toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    showToast("Choose a JPG, JPEG, or PNG image.");
    return false;
  }
  if (file.size === 0) {
    showToast("That image file is empty.");
    return false;
  }
  if (file.size > MAX_FILE_BYTES) {
    showToast("The image must be 5 MB or smaller.");
    return false;
  }
  if (file.type && !["image/jpeg", "image/png"].includes(file.type)) {
    showToast("The selected file is not a supported image format.");
    return false;
  }
  return true;
}

async function handleFile(file) {
  if (!file || !validateFile(file)) return;
  const previewUrl = URL.createObjectURL(file);
  const image = new Image();
  image.src = previewUrl;
  try {
    await image.decode();
  } catch (error) {
    URL.revokeObjectURL(previewUrl);
    showToast("This file could not be opened as an image.");
    return;
  }
  URL.revokeObjectURL(previewUrl);
  setSelectedImage(file);
}

function createThumbnail() {
  const image = new Image();
  image.src = selectedPreviewUrl;
  return image.decode().then(() => {
    const canvas = document.createElement("canvas");
    const size = 128;
    const scale = Math.min(size / image.naturalWidth, size / image.naturalHeight);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image preview is unavailable.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.76);
  });
}

function renderProbabilities(probabilities) {
  probabilityList.replaceChildren();
  const ordered = probabilities
    ? [...probabilities].sort((a, b) => a.class_index - b.class_index)
    : CLASS_NAMES.map((class_name, class_index) => ({
        class_name,
        class_index,
        percentage: 0,
      }));
  const highestIndex = probabilities
    ? probabilities.reduce(
        (best, item) => item.probability > best.probability ? item : best,
        probabilities[0],
      ).class_index
    : -1;

  for (const item of ordered) {
    const row = document.createElement("div");
    row.className = `probability-row${item.class_index === highestIndex ? " is-top" : ""}`;
    const topline = document.createElement("div");
    topline.className = "probability-topline";
    const name = document.createElement("span");
    name.textContent = item.class_name;
    const value = document.createElement("span");
    value.className = "probability-value";
    value.textContent = `${Number(item.percentage).toFixed(2)}%`;
    const track = document.createElement("div");
    track.className = "probability-track";
    const bar = document.createElement("span");
    bar.style.width = `${Math.max(0, Math.min(100, Number(item.percentage)))}%`;
    track.append(bar);
    topline.append(name, value);
    row.append(topline, track);
    probabilityList.append(row);
  }
}

function updateStatistics() {
  document.querySelector("#totalPredictions").textContent = String(history.length);
  const last = history[0];
  document.querySelector("#lastCategory").textContent = last?.category ?? "—";
  const average = history.length
    ? history.reduce((total, item) => total + Number(item.confidence), 0) / history.length
    : null;
  document.querySelector("#averageConfidence").textContent =
    average === null ? "—" : `${average.toFixed(2)}%`;
}

function renderHistory() {
  historyList.replaceChildren();
  clearHistoryButton.hidden = history.length === 0;
  if (!history.length) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = "Your recent classifications will show up here.";
    historyList.append(empty);
    updateStatistics();
    return;
  }

  for (const item of history) {
    const row = document.createElement("div");
    row.className = "history-item";
    const thumbnail = document.createElement("img");
    thumbnail.src = item.thumbnail;
    thumbnail.alt = "";
    const copy = document.createElement("div");
    copy.className = "history-item-copy";
    const category = document.createElement("strong");
    category.textContent = item.category;
    const confidence = document.createElement("span");
    confidence.textContent = `${Number(item.confidence).toFixed(2)}% confidence`;
    const time = document.createElement("time");
    time.dateTime = item.timestamp;
    time.textContent = new Date(item.timestamp).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const remove = document.createElement("button");
    remove.className = "remove-history";
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${item.category} prediction`);
    remove.textContent = "×";
    remove.addEventListener("click", () => removeHistoryItem(item.id));
    copy.append(category, confidence);
    row.append(thumbnail, copy, time, remove);
    historyList.append(row);
  }
  updateStatistics();
}

function showPrediction(data) {
  resultEmpty.hidden = true;
  resultContent.hidden = false;
  loadingState.hidden = true;
  document.querySelector("#resultImage").src = selectedPreviewUrl;
  document.querySelector("#predictedCategory").textContent = data.predicted_category;
  document.querySelector("#classIndex").textContent = String(data.class_index);
  document.querySelector("#confidenceValue").textContent = `${data.confidence.toFixed(2)}%`;
  document.querySelector("#confidenceBar").style.width =
    `${Math.max(0, Math.min(100, data.confidence))}%`;
  renderProbabilities(data.probabilities);
}

async function predictImage() {
  if (!selectedFile || predictButton.disabled) return;
  predictButton.disabled = true;
  predictButton.classList.add("is-loading");
  removeImageButton.disabled = true;
  clearCurrentButton.disabled = true;
  predictButton.querySelector(".button-label").textContent = "Analysing image";
  resultEmpty.hidden = true;
  resultContent.hidden = true;
  loadingState.hidden = false;

  try {
    const thumbnail = await createThumbnail();
    const formData = new FormData();
    formData.append("image", selectedFile);
    const response = await fetch("/predict", { method: "POST", body: formData });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "The image could not be classified.");
    showPrediction(data);
    history.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      category: data.predicted_category,
      confidence: data.confidence,
      thumbnail,
      timestamp: new Date().toISOString(),
    });
    if (!saveHistory()) history.shift();
    renderHistory();
  } catch (error) {
    resetPredictionDisplay();
    showToast(error instanceof Error ? error.message : "The image could not be classified.");
  } finally {
    predictButton.disabled = !selectedFile;
    predictButton.classList.remove("is-loading");
    removeImageButton.disabled = false;
    clearCurrentButton.disabled = false;
    predictButton.querySelector(".button-label").textContent = "Predict image";
  }
}

async function clearCurrentPrediction() {
  removeSelectedImage();
  try {
    const response = await fetch("/clear", { method: "POST" });
    if (!response.ok) throw new Error("The current prediction could not be cleared.");
  } catch (error) {
    showToast(error instanceof Error ? error.message : "The current prediction could not be cleared.");
  }
}

function removeHistoryItem(id) {
  history = history.filter((item) => item.id !== id);
  saveHistory();
  renderHistory();
}

function clearHistory() {
  if (!window.confirm("Clear all recent predictions and reset your statistics?")) return;
  history = [];
  saveHistory();
  renderHistory();
}

imageInput.addEventListener("change", (event) => {
  handleFile(event.target.files[0]);
});
removeImageButton.addEventListener("click", removeSelectedImage);
predictButton.addEventListener("click", predictImage);
clearCurrentButton.addEventListener("click", clearCurrentPrediction);
clearHistoryButton.addEventListener("click", clearHistory);

for (const eventName of ["dragenter", "dragover"]) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.add("is-dragging");
  });
}
for (const eventName of ["dragleave", "drop"]) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.remove("is-dragging");
  });
}
dropzone.addEventListener("drop", (event) => {
  handleFile(event.dataTransfer.files[0]);
});

renderProbabilities(null);
renderHistory();

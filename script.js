const TASKS_STORAGE_KEY = "cest-cherife-todo.tasks";
const THEME_STORAGE_KEY = "cest-cherife-todo.theme";

const root = document.documentElement;

const shell = {
  form: document.querySelector("[data-task-form]"),
  controls: document.querySelector(".controls"),
  themeToggleButton: document.querySelector("[data-theme-toggle]"),
  taskInput: document.querySelector("[data-task-input]"),
  notesToggleButton: document.querySelector("[data-notes-toggle]"),
  notesPanel: document.querySelector("[data-notes-panel]"),
  notesInput: document.querySelector("[data-notes-input]"),
  addTaskButton: document.querySelector("[data-add-task]"),
  searchToggleButton: document.querySelector("[data-search-toggle]"),
  searchPanel: document.querySelector("[data-search-panel]"),
  searchInput: document.querySelector("[data-search-input]"),
  filterButtons: document.querySelectorAll("[data-filter]"),
  taskList: document.querySelector("[data-task-list]"),
  emptyState: document.querySelector("[data-empty-state]"),
  emptyBrand: document.querySelector(".empty-brand"),
  emptyTitle: document.querySelector(".empty-title"),
  emptyCopy: document.querySelector(".empty-copy"),
  taskCount: document.querySelector("[data-task-count]"),
  taskCountLabel: document.querySelector("[data-task-count-label]"),
  clearCompletedButton: document.querySelector("[data-clear-completed]")
};

const state = {
  tasks: [],
  filter: "all",
  searchQuery: "",
  editingTaskId: null,
  draftText: "",
  draftNotes: "",
  theme: "light"
};

function getPreferredTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function loadThemeFromStorage() {
  try {
    const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (storedTheme === "light" || storedTheme === "dark") {
      return storedTheme;
    }
  } catch (error) {
    console.warn("Unable to read saved theme from localStorage.", error);
  }

  return null;
}

function saveThemeToStorage(theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    console.warn("Unable to save theme to localStorage.", error);
  }
}

function applyTheme(theme, shouldPersist = true) {
  const resolvedTheme = theme === "dark" ? "dark" : "light";
  state.theme = resolvedTheme;
  root.dataset.theme = resolvedTheme;

  if (!shell.themeToggleButton) {
    if (shouldPersist) {
      saveThemeToStorage(resolvedTheme);
    }
    return;
  }

  const isDark = resolvedTheme === "dark";
  shell.themeToggleButton.setAttribute("aria-pressed", String(isDark));
  shell.themeToggleButton.setAttribute(
    "aria-label",
    isDark ? "Switch to light theme" : "Switch to dark theme"
  );

  if (shouldPersist) {
    saveThemeToStorage(resolvedTheme);
  }
}

function normalizeTaskText(text) {
  return text.trim().toLowerCase();
}

function isStoredTask(task) {
  return (
    typeof task === "object" &&
    task !== null &&
    typeof task.id === "string" &&
    typeof task.text === "string" &&
    typeof task.notes === "string" &&
    typeof task.completed === "boolean" &&
    typeof task.createdAt === "string"
  );
}

function loadTasksFromStorage() {
  const storedTasks = localStorage.getItem(TASKS_STORAGE_KEY);
  if (!storedTasks) {
    return;
  }

  try {
    const parsedTasks = JSON.parse(storedTasks);
    if (!Array.isArray(parsedTasks)) {
      return;
    }

    state.tasks = parsedTasks.filter(isStoredTask);
  } catch (error) {
    console.warn("Unable to read saved tasks from localStorage.", error);
  }
}

function saveTasksToStorage() {
  try {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(state.tasks));
  } catch (error) {
    console.warn("Unable to save tasks to localStorage.", error);
  }
}

function updateTaskCounter() {
  if (!shell.taskCount || !shell.taskCountLabel) {
    return;
  }

  const activeTasks = state.tasks.filter((task) => !task.completed).length;
  shell.taskCount.textContent = String(activeTasks);
  shell.taskCountLabel.textContent = activeTasks === 1 ? "task left" : "tasks left";
}

function updateClearCompletedButtonState() {
  if (!shell.clearCompletedButton) {
    return;
  }

  const hasCompletedTasks = state.tasks.some((task) => task.completed);
  shell.clearCompletedButton.disabled = !hasCompletedTasks;
  shell.clearCompletedButton.setAttribute("aria-disabled", String(!hasCompletedTasks));
}

function updateFilterButtonState() {
  for (const button of shell.filterButtons) {
    const buttonFilter = button.dataset.filter;
    const isActive = buttonFilter === state.filter;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
}

function applyTaskFilter(task) {
  if (state.filter === "active") {
    return !task.completed;
  }

  if (state.filter === "completed") {
    return task.completed;
  }

  return true;
}

function applyTaskSearch(task) {
  const query = state.searchQuery.trim().toLowerCase();
  if (query === "") {
    return true;
  }

  const taskText = task.text.toLowerCase();
  const taskNotes = task.notes.toLowerCase();
  return taskText.includes(query) || taskNotes.includes(query);
}

function getVisibleTasks() {
  return state.tasks.filter((task) => applyTaskFilter(task) && applyTaskSearch(task));
}

function updateEmptyStateContent(hasTasks, hasVisibleTasks) {
  if (!shell.emptyState || !shell.emptyTitle || !shell.emptyCopy || !shell.emptyBrand) {
    return;
  }

  if (!hasTasks) {
    shell.emptyBrand.hidden = false;
    shell.emptyCopy.hidden = false;
    shell.emptyTitle.textContent = "No task yet";
    shell.emptyCopy.textContent = "Start by adding your first task above.";
    return;
  }

  if (!hasVisibleTasks) {
    const queryText = state.searchQuery.trim();
    shell.emptyBrand.hidden = true;
    shell.emptyCopy.hidden = true;
    if (queryText !== "") {
      shell.emptyTitle.textContent = `No task found for "${queryText}"`;
      return;
    }

    if (state.filter === "active") {
      shell.emptyTitle.textContent = "No active tasks";
      return;
    }

    if (state.filter === "completed") {
      shell.emptyTitle.textContent = "No completed tasks";
    }
  }
}

function renderTask(task) {
  const item = document.createElement("li");
  item.className = "task-item";
  if (task.completed) {
    item.classList.add("is-completed");
  }

  if (state.editingTaskId === task.id) {
    const editForm = document.createElement("form");
    editForm.className = "task-edit-form";
    editForm.dataset.taskId = task.id;

    const textField = document.createElement("div");
    textField.className = "field";

    const textLabel = document.createElement("label");
    textLabel.className = "visually-hidden";
    textLabel.htmlFor = `edit-task-text-${task.id}`;
    textLabel.textContent = "Task text";

    const textInput = document.createElement("input");
    textInput.id = `edit-task-text-${task.id}`;
    textInput.type = "text";
    textInput.value = state.draftText;
    textInput.autocomplete = "off";
    textInput.dataset.editText = "true";

    textField.append(textLabel, textInput);

    const notesField = document.createElement("div");
    notesField.className = "field";

    const notesLabel = document.createElement("label");
    notesLabel.className = "visually-hidden";
    notesLabel.htmlFor = `edit-task-notes-${task.id}`;
    notesLabel.textContent = "Task notes";

    const notesInput = document.createElement("textarea");
    notesInput.id = `edit-task-notes-${task.id}`;
    notesInput.rows = 3;
    notesInput.value = state.draftNotes;
    notesInput.dataset.editNotes = "true";

    notesField.append(notesLabel, notesInput);

    const editActions = document.createElement("div");
    editActions.className = "task-edit-actions";

    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.className = "primary-button";
    saveButton.textContent = "Save";

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "ghost-button";
    cancelButton.dataset.action = "cancel-edit";
    cancelButton.dataset.taskId = task.id;
    cancelButton.textContent = "Cancel";

    editActions.append(saveButton, cancelButton);
    editForm.append(textField, notesField, editActions);
    item.append(editForm);

    return item;
  }

  const taskMain = document.createElement("div");
  taskMain.className = "task-item-main";

  const toggleButton = document.createElement("button");
  toggleButton.type = "button";
  toggleButton.className = "task-toggle";
  toggleButton.dataset.action = "toggle-task";
  toggleButton.dataset.taskId = task.id;
  toggleButton.setAttribute("aria-pressed", String(task.completed));
  toggleButton.setAttribute(
    "aria-label",
    task.completed ? `Mark "${task.text}" as active` : `Mark "${task.text}" as completed`
  );
  toggleButton.textContent = task.completed ? "✓" : "";

  const taskContent = document.createElement("div");
  taskContent.className = "task-content";

  const text = document.createElement("p");
  text.className = "task-item-text";
  text.textContent = task.text;
  taskContent.append(text);

  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.className = "task-edit";
  editButton.dataset.action = "start-edit";
  editButton.dataset.taskId = task.id;
  editButton.setAttribute("aria-label", `Edit task: ${task.text}`);
  editButton.textContent = "Edit";

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "task-delete";
  deleteButton.dataset.action = "delete-task";
  deleteButton.dataset.taskId = task.id;
  deleteButton.setAttribute("aria-label", `Delete task: ${task.text}`);
  deleteButton.textContent = "Delete";

  taskMain.append(toggleButton, taskContent, editButton, deleteButton);
  item.append(taskMain);

  return item;
}

function renderTasks() {
  if (!shell.taskList || !shell.emptyState) {
    return;
  }

  shell.taskList.textContent = "";

  const visibleTasks = getVisibleTasks();
  const fragment = document.createDocumentFragment();
  for (const task of visibleTasks) {
    fragment.append(renderTask(task));
  }

  shell.taskList.append(fragment);
  const hasTasks = state.tasks.length > 0;
  const hasVisibleTasks = visibleTasks.length > 0;
  shell.taskList.hidden = !hasVisibleTasks;
  shell.emptyState.hidden = hasTasks && hasVisibleTasks;
  updateEmptyStateContent(hasTasks, hasVisibleTasks);
  updateFilterButtonState();
  updateClearCompletedButtonState();
  updateTaskCounter();
}

function clearComposerForm() {
  if (!shell.form || !shell.taskInput || !shell.notesInput) {
    return;
  }

  shell.form.reset();
  setNotesPanelOpen(false);
  shell.taskInput.setCustomValidity("");
  shell.taskInput.focus();
  state.draftText = "";
  state.draftNotes = "";
}

function setTaskInputError(message) {
  if (!shell.taskInput) {
    return;
  }

  shell.taskInput.setCustomValidity(message);
  shell.taskInput.reportValidity();
}

function taskExists(taskText) {
  return hasDuplicateTaskText(taskText);
}

function hasDuplicateTaskText(taskText, ignoredTaskId = null) {
  const normalizedNewTask = normalizeTaskText(taskText);
  return state.tasks.some((task) => {
    if (task.id === ignoredTaskId) {
      return false;
    }

    return normalizeTaskText(task.text) === normalizedNewTask;
  });
}

function createTask(text, notes) {
  return {
    id: crypto.randomUUID(),
    text,
    notes,
    completed: false,
    createdAt: new Date().toISOString()
  };
}

function handleTaskSubmit(event) {
  event.preventDefault();

  if (!shell.taskInput || !shell.notesInput) {
    return;
  }

  shell.taskInput.setCustomValidity("");

  const text = shell.taskInput.value.trim();
  const notes = shell.notesInput.value.trim();

  state.draftText = shell.taskInput.value;
  state.draftNotes = shell.notesInput.value;

  if (text === "") {
    setTaskInputError("Task text cannot be empty.");
    return;
  }

  if (taskExists(text)) {
    setTaskInputError("That task already exists.");
    return;
  }

  shell.taskInput.setCustomValidity("");

  state.tasks.push(createTask(text, notes));
  saveTasksToStorage();
  renderTasks();
  clearComposerForm();
}

function focusCurrentEditTextInput() {
  if (!shell.taskList || state.editingTaskId === null) {
    return;
  }

  const editInput = shell.taskList.querySelector(`[data-edit-text][id="edit-task-text-${state.editingTaskId}"]`);
  if (!editInput) {
    return;
  }

  editInput.focus();
  editInput.select();
}

function startTaskEdit(taskId) {
  const task = state.tasks.find((currentTask) => currentTask.id === taskId);
  if (!task) {
    return;
  }

  state.editingTaskId = task.id;
  state.draftText = task.text;
  state.draftNotes = task.notes;
  renderTasks();
  focusCurrentEditTextInput();
}

function cancelTaskEdit(taskId) {
  if (state.editingTaskId === null) {
    return;
  }

  if (taskId && taskId !== state.editingTaskId) {
    return;
  }

  state.editingTaskId = null;
  state.draftText = "";
  state.draftNotes = "";
  renderTasks();
}

function getEditFormFields(editForm) {
  const textInput = editForm.querySelector("[data-edit-text]");
  const notesInput = editForm.querySelector("[data-edit-notes]");
  if (!textInput || !notesInput) {
    return null;
  }

  return { textInput, notesInput };
}

function saveTaskEdit(taskId, editForm) {
  const task = state.tasks.find((currentTask) => currentTask.id === taskId);
  if (!task) {
    return false;
  }

  const fields = getEditFormFields(editForm);
  if (!fields) {
    return false;
  }

  const { textInput, notesInput } = fields;
  const nextText = textInput.value.trim();
  const nextNotes = notesInput.value.trim();

  state.draftText = textInput.value;
  state.draftNotes = notesInput.value;

  if (nextText === "") {
    textInput.setCustomValidity("Task text cannot be empty.");
    textInput.reportValidity();
    textInput.focus();
    return false;
  }

  if (hasDuplicateTaskText(nextText, taskId)) {
    textInput.setCustomValidity("That task already exists.");
    textInput.reportValidity();
    textInput.focus();
    return false;
  }

  textInput.setCustomValidity("");
  task.text = nextText;
  task.notes = nextNotes;
  state.editingTaskId = null;
  state.draftText = "";
  state.draftNotes = "";
  saveTasksToStorage();
  renderTasks();
  return true;
}

function toggleTask(taskId) {
  const task = state.tasks.find((currentTask) => currentTask.id === taskId);
  if (!task) {
    return;
  }

  task.completed = !task.completed;
  saveTasksToStorage();
  renderTasks();
}

function deleteTask(taskId) {
  const task = state.tasks.find((currentTask) => currentTask.id === taskId);
  if (!task) {
    return;
  }

  const shouldDelete = window.confirm(`Delete "${task.text}"?`);
  if (!shouldDelete) {
    return;
  }

  state.tasks = state.tasks.filter((currentTask) => currentTask.id !== taskId);
  if (state.editingTaskId === taskId) {
    state.editingTaskId = null;
    state.draftText = "";
    state.draftNotes = "";
  }
  saveTasksToStorage();
  renderTasks();
}

function clearCompletedTasks() {
  const hasCompletedTasks = state.tasks.some((task) => task.completed);
  if (!hasCompletedTasks) {
    return;
  }

  const shouldClearCompleted = window.confirm("Clear all completed tasks?");
  if (!shouldClearCompleted) {
    return;
  }

  state.tasks = state.tasks.filter((task) => !task.completed);
  if (state.editingTaskId && !state.tasks.some((task) => task.id === state.editingTaskId)) {
    state.editingTaskId = null;
    state.draftText = "";
    state.draftNotes = "";
  }

  saveTasksToStorage();
  renderTasks();
}

function handleTaskListClick(event) {
  if (!shell.taskList) {
    return;
  }

  const actionButton = event.target.closest("button[data-action]");
  if (!actionButton || !shell.taskList.contains(actionButton)) {
    return;
  }

  const { action, taskId } = actionButton.dataset;
  if (!taskId) {
    return;
  }

  if (action === "toggle-task") {
    toggleTask(taskId);
    return;
  }

  if (action === "start-edit") {
    startTaskEdit(taskId);
    return;
  }

  if (action === "cancel-edit") {
    cancelTaskEdit(taskId);
    return;
  }

  if (action === "delete-task") {
    deleteTask(taskId);
  }
}

function handleTaskListSubmit(event) {
  if (!shell.taskList) {
    return;
  }

  const editForm = event.target.closest("form.task-edit-form");
  if (!editForm || !shell.taskList.contains(editForm)) {
    return;
  }

  event.preventDefault();

  const { taskId } = editForm.dataset;
  if (!taskId) {
    return;
  }

  saveTaskEdit(taskId, editForm);
}

function handleTaskListFocusOut(event) {
  if (!shell.taskList) {
    return;
  }

  const editForm = event.target.closest("form.task-edit-form");
  if (!editForm || !shell.taskList.contains(editForm)) {
    return;
  }

  const nextFocusedElement = event.relatedTarget;
  if (nextFocusedElement && editForm.contains(nextFocusedElement)) {
    return;
  }

  const { taskId } = editForm.dataset;
  if (!taskId) {
    return;
  }

  saveTaskEdit(taskId, editForm);
}

function handleTaskListKeydown(event) {
  if (!shell.taskList) {
    return;
  }

  const editForm = event.target.closest("form.task-edit-form");
  if (!editForm || !shell.taskList.contains(editForm)) {
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    const { taskId } = editForm.dataset;
    if (!taskId) {
      return;
    }

    cancelTaskEdit(taskId);
    return;
  }

  if (event.key === "Enter" && event.target.matches("[data-edit-text]")) {
    event.preventDefault();
    const { taskId } = editForm.dataset;
    if (!taskId) {
      return;
    }

    saveTaskEdit(taskId, editForm);
  }
}

function setFilter(nextFilter) {
  if (nextFilter !== "all" && nextFilter !== "active" && nextFilter !== "completed") {
    return;
  }

  state.filter = nextFilter;
  renderTasks();
}

function handleFilterButtonClick(event) {
  const { filter } = event.currentTarget.dataset;
  if (!filter) {
    return;
  }

  setFilter(filter);
}

function handleSearchInput(event) {
  state.searchQuery = event.target.value;
  renderTasks();
}

function isSearchPanelOpen() {
  return Boolean(shell.searchPanel && !shell.searchPanel.hidden);
}

function setSearchPanelOpen(isOpen, shouldFocusSearch = false) {
  if (!shell.searchPanel || !shell.searchToggleButton || !shell.controls) {
    return;
  }

  shell.searchPanel.hidden = !isOpen;
  shell.controls.classList.toggle("is-search-open", isOpen);
  shell.searchToggleButton.setAttribute("aria-expanded", String(isOpen));
  shell.searchToggleButton.setAttribute("aria-label", isOpen ? "Hide search" : "Show search");

  if (isOpen && shouldFocusSearch && shell.searchInput) {
    shell.searchInput.focus();
  }
}

function handleSearchToggleClick() {
  const nextSearchOpen = !isSearchPanelOpen();
  setSearchPanelOpen(nextSearchOpen, nextSearchOpen);
}

function handleDocumentKeydown(event) {
  if (event.key !== "Escape" || !isSearchPanelOpen()) {
    return;
  }

  event.preventDefault();
  setSearchPanelOpen(false);
  if (shell.searchToggleButton) {
    shell.searchToggleButton.focus();
  }
}

function handleClearCompletedClick() {
  clearCompletedTasks();
}

function isNotesPanelOpen() {
  return Boolean(shell.notesPanel && !shell.notesPanel.hidden);
}

function setNotesPanelOpen(isOpen) {
  if (!shell.notesPanel || !shell.notesToggleButton) {
    return;
  }

  shell.notesPanel.hidden = !isOpen;
  shell.notesToggleButton.setAttribute("aria-expanded", String(isOpen));
  shell.notesToggleButton.textContent = isOpen ? "Hide notes" : "Add notes";
}

function handleNotesToggleClick() {
  const nextNotesOpen = !isNotesPanelOpen();
  setNotesPanelOpen(nextNotesOpen);
  if (nextNotesOpen && shell.notesInput) {
    shell.notesInput.focus();
  }
}

function initializeTaskComposer() {
  if (!shell.form) {
    return;
  }

  shell.form.addEventListener("submit", handleTaskSubmit);
  if (shell.taskInput) {
    shell.taskInput.addEventListener("input", () => {
      shell.taskInput.setCustomValidity("");
    });
  }

  if (!shell.notesPanel || !shell.notesToggleButton) {
    return;
  }

  setNotesPanelOpen(false);
  shell.notesToggleButton.addEventListener("click", handleNotesToggleClick);
}

function initializeTaskActions() {
  if (!shell.taskList) {
    return;
  }

  shell.taskList.addEventListener("click", handleTaskListClick);
  shell.taskList.addEventListener("submit", handleTaskListSubmit);
  shell.taskList.addEventListener("focusout", handleTaskListFocusOut);
  shell.taskList.addEventListener("keydown", handleTaskListKeydown);
}

function initializeTaskFiltersAndSearch() {
  for (const button of shell.filterButtons) {
    button.addEventListener("click", handleFilterButtonClick);
  }

  if (!shell.searchInput) {
    return;
  }

  shell.searchInput.addEventListener("input", handleSearchInput);

  if (!shell.searchPanel || !shell.searchToggleButton || !shell.controls) {
    return;
  }

  setSearchPanelOpen(false);
  shell.searchToggleButton.addEventListener("click", handleSearchToggleClick);
  document.addEventListener("keydown", handleDocumentKeydown);
}

function initializeClearCompleted() {
  if (!shell.clearCompletedButton) {
    return;
  }

  shell.clearCompletedButton.addEventListener("click", handleClearCompletedClick);
}

function initializeThemeToggle() {
  const savedTheme = loadThemeFromStorage();
  if (savedTheme) {
    applyTheme(savedTheme, false);
  } else {
    applyTheme(getPreferredTheme(), false);
  }

  if (!shell.themeToggleButton) {
    return;
  }

  shell.themeToggleButton.addEventListener("click", () => {
    const nextTheme = state.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
  });
}

function initializeApp() {
  loadTasksFromStorage();
  initializeTaskComposer();
  initializeTaskActions();
  initializeTaskFiltersAndSearch();
  initializeClearCompleted();
  initializeThemeToggle();
  renderTasks();
}

initializeApp();

window.todoShell = shell;
window.todoState = state;

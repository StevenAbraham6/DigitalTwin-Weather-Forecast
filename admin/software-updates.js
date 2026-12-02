(() => {
  const byId = (id) => document.getElementById(id);
  const shortCommit = (commit) => commit ? commit.slice(0, 7) : "unknown";
  const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
  const rolloutLabels = {
    preparing: "Preparing update", workers: "Updating cluster", master: "Master restarting. Reconnecting…",
    verifying: "Verifying cluster", complete: "Update complete", failed: "Update paused", recovering: "Restoring the previous release",
  };

  function text(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }

  function info(id, label, details) {
    const wrapper = document.createElement("span");
    wrapper.className = "software-info";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chassis-sync-icon";
    button.textContent = "i";
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-describedby", id);
    const tooltip = document.createElement("span");
    tooltip.className = "chassis-sync-tooltip";
    tooltip.id = id;
    tooltip.setAttribute("role", "tooltip");
    tooltip.textContent = details;
    wrapper.append(button, tooltip);
    return wrapper;
  }

  function mismatchDetails(mismatch) {
    return `This node is running ${shortCommit(mismatch.actual)}. The master requires ${shortCommit(mismatch.expected)}. Registration and execution are blocked.`;
  }

  function renderMismatch(element, mismatch) {
    element.hidden = !mismatch;
    const details = mismatch?.updating ? "updating" : mismatch ? mismatchDetails(mismatch) : "";
    if (element.dataset.details === details) return;
    element.dataset.details = details;
    element.replaceChildren();
    if (mismatch?.updating) {
      element.textContent = "Software update in progress. This node will rejoin when the master is on the same release.";
    } else if (mismatch) {
      const badge = info(`${element.id}-details`, "Software version details", details);
      badge.dataset.notice = "";
      element.append("This node cannot join the master or run jobs due to a software version mismatch. ", badge);
    }
  }

  function nodeState(node, state) {
    const { phase, online, commit, error } = node;
    const { rollout } = state;
    const target = shortCommit(rollout?.targetCommit || state.commit);
    if (["failed", "catchup-failed"].includes(phase)) return ["Update failed", "danger", error, true];
    if (phase === "pending") return [online ? "Update pending" : "Offline · Update pending", "muted",
      `Last reported version ${shortCommit(commit)}. This node will update to ${target} when it reconnects and the cluster is idle.`];
    if (phase === "catching-up") return ["Updating to the deployed release", "info"];
    if (rollout && !["complete", "failed"].includes(rollout.phase)) {
      const labels = {
        waiting: "Waiting to prepare", preparing: "Preparing", prepared: rollout.phase === "preparing" ? "Prepared" : "Waiting to restart",
        restarting: "Restarting", updated: rollout.phase === "verifying" ? "Rejoining" : "Updated", verifying: "Verifying",
      };
      if (labels[phase]) return [labels[phase], labels[phase] === "Updated" ? "success" : "info"];
    }
    if (!online) return ["Offline", "muted", `Last reported version ${shortCommit(commit)}.`];
    if (!commit || commit !== state.commit) return ["Version mismatch", "warning", mismatchDetails({ actual: commit, expected: state.commit })];
    return ["Up to date", "success"];
  }

  class SoftwarePanel {
    constructor(request) {
      this.request = request;
      this.state = null;
      this.sequence = 0;
      this.visible = false;
      this.busy = false;
      this.timer = null;
      this.branch = byId("software-branch");
      this.check = byId("software-check");
      this.start = byId("software-start");
      this.confirm = byId("software-confirm");
      this.nodes = byId("software-nodes");
      this.branch.addEventListener("change", () => this.render());
      this.check.addEventListener("click", () => this.action("check", { branch: this.branch.value }));
      this.start.addEventListener("click", () => this.showConfirmation());
      this.confirm.addEventListener("close", () => {
        if (this.confirm.returnValue === "update") this.action("start", this.pendingRelease);
      });
    }

    setVisible(visible) {
      if (visible === this.visible) return;
      this.visible = visible;
      clearTimeout(this.timer);
      if (visible) this.poll();
      else this.sequence += 1;
    }

    async poll() {
      if (!this.visible || this.busy) return;
      clearTimeout(this.timer);
      const sequence = ++this.sequence;
      try {
        const state = await this.request("/api/admin/software", { signal: AbortSignal.timeout(6500) });
        if (sequence !== this.sequence) return;
        this.state = state;
        this.render();
        if (this.pollError) { this.showError(""); this.pollError = false; }
      } catch (error) {
        if (sequence !== this.sequence) return;
        if (this.state?.maintenance && !byId("software-rollout").hidden) {
          text(byId("software-rollout-stage"), this.state.rollout?.phase === "master"
            ? rolloutLabels.master : "Connection interrupted. Reconnecting…");
        } else {
          this.pollError = true;
          this.showError(error.message);
        }
      } finally {
        if (sequence === this.sequence) this.schedule();
      }
    }

    schedule(delay) {
      clearTimeout(this.timer);
      if (this.visible && !this.busy) this.timer = setTimeout(() => this.poll(), delay || (this.state?.maintenance ? 1500 : 5000));
    }

    async action(action, body) {
      if (this.busy) return;
      if (action === "check" && this.state?.rollout?.phase === "complete") {
        this.dismissedRolloutId = this.state.rollout.id;
      }
      this.busy = true;
      this.sequence += 1;
      clearTimeout(this.timer);
      this.showError("");
      this.render();
      try {
        this.state = await this.request(`/api/admin/software/${action}`, { method: "POST", body: JSON.stringify(body) });
      } catch (error) { this.showError(error.message); }
      finally {
        this.busy = false;
        this.render();
        this.schedule(1000);
      }
    }

    showError(message) {
      const element = byId("software-error");
      element.hidden = !message;
      text(element, message);
    }

    showConfirmation() {
      const selected = this.state?.checks.find((check) => check.branch === this.branch.value && check.available);
      if (!selected) return;
      this.pendingRelease = { branch: selected.branch, checkedAt: selected.at };
      const target = selected.branch === this.state.branch ? `Install the update for ${selected.branch}`
        : `Switch from ${this.state.branch || "the deployed release"} to ${selected.branch}`;
      text(byId("software-confirm-release"), `${target} and restart the reachable nodes.`);
      const offline = this.state.nodes.filter((node) => !node.online).length;
      const nodeText = offline === 1 ? "1 offline slave will" : `${offline} offline slaves will`;
      const notice = byId("software-confirm-offline");
      notice.hidden = !offline;
      text(notice, `${nodeText} update when back online and the cluster is idle.`);
      this.confirm.returnValue = "";
      this.confirm.showModal();
    }

    render() {
      if (!this.state) { this.check.disabled = this.busy; return; }
      const state = this.state;
      const options = JSON.stringify(state.branches);
      text(byId("software-deployed-branch"), state.branch || "Unknown");
      if (options !== this.optionsSignature) {
        const previous = this.branch.value;
        this.branch.replaceChildren(...state.branches.map((branch) => new Option(branch, branch)));
        if (state.branches.includes(previous)) this.branch.value = previous;
        else if (state.branches.includes(state.branch)) this.branch.value = state.branch;
        this.optionsSignature = options;
      }
      const selected = state.checks.find((check) => check.branch === this.branch.value);
      const active = state.rollout && !["complete", "failed"].includes(state.rollout.phase);
      byId("software-fields").hidden = Boolean(active);
      this.branch.disabled = this.busy || !state.branches.length || Boolean(active);
      this.check.disabled = this.busy || Boolean(active);
      this.start.hidden = !selected?.available || Boolean(active);
      this.start.disabled = this.busy || Boolean(state.runningJob) || state.maintenance || !state.managed;
      const result = byId("software-check-result");
      result.hidden = !selected || Boolean(active);
      result.dataset.available = String(Boolean(selected?.available));
      if (selected) {
        text(byId("software-check-summary"), selected.available ? `Update available for ${selected.branch}.` : `No updates for ${selected.branch}.`);
        const time = byId("software-check-time");
        time.dateTime = selected.at;
        text(time, dateFormat.format(new Date(selected.at)));
      }
      const blocker = byId("software-blocker");
      const message = state.runningJob ? `Job running on ${state.runningJob}. Updates are blocked until the job finishes.`
        : !state.managed ? "Start the master with npm run start:managed to install updates." : "";
      blocker.hidden = !message;
      text(blocker, message);
      this.renderRollout(state);
      this.renderNodes(state);
    }

    renderRollout(state) {
      const { rollout } = state;
      const dismissed = rollout?.phase === "complete" && (rollout.progressDismissed || rollout.id === this.dismissedRolloutId);
      const section = byId("software-rollout");
      section.hidden = !rollout || dismissed;
      if (section.hidden) return;
      const failed = state.nodes.some((node) => node.phase === "catchup-failed");
      const title = rollout.phase === "complete" && failed ? "A node needs attention" : rolloutLabels[rollout.phase];
      text(byId("software-rollout-stage"), title);
      text(byId("software-rollout-count"), `${rollout.updated} of ${rollout.total} reachable nodes updated`);
      const progress = byId("software-progress");
      progress.max = Math.max(1, rollout.total);
      progress.value = rollout.updated;
      progress.dataset.tone = failed || rollout.phase === "failed" ? "warning" : rollout.phase === "complete" ? "success" : "progress";
      const target = byId("software-rollout-target");
      const note = rollout.error || (rollout.branch !== state.branch ? `Target branch ${rollout.branch}` : "");
      target.hidden = !note;
      text(target, note);
    }

    renderNodes(state) {
      const signature = JSON.stringify([state.nodes, state.rollout?.phase, state.rollout?.targetCommit, state.commit, state.runningJob, this.busy]);
      if (signature === this.nodeSignature) return;
      this.nodeSignature = signature;
      this.nodes.replaceChildren(...state.nodes.map((node, index) => {
        const row = document.createElement("li");
        const name = document.createElement("strong");
        name.textContent = node.name;
        const status = document.createElement("span");
        status.className = "software-node-state";
        const [label, tone, details, retry] = nodeState(node, state);
        status.dataset.tone = tone;
        status.textContent = label;
        if (details) status.append(info(`software-node-details-${index}`, `${node.name} update details`, details));
        if (retry && ["complete", "failed"].includes(state.rollout?.phase)) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "quiet-button";
          button.textContent = "Retry";
          button.setAttribute("aria-label", `Retry update for ${node.name}`);
          button.disabled = this.busy || Boolean(state.runningJob) || state.maintenance;
          button.addEventListener("click", () => this.action("retry", { nodeId: node.id }));
          status.append(button);
        }
        row.append(name, status);
        return row;
      }));
    }
  }

  window.SoftwarePanel = SoftwarePanel;
  window.softwareMismatchDetails = mismatchDetails;
  window.renderSoftwareMismatch = renderMismatch;
})();

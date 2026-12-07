class CalendarStorms {
  constructor({ grid, dialog, panel, status, dateFormat, api }) {
    Object.assign(this, { grid, dialog, panel, status, dateFormat, api });
    this.stormsByDate = new Map();
    this.panel.addEventListener("pointerenter", () => clearTimeout(this.dismissTimer));
    this.panel.addEventListener("pointerleave", () => this.dismissSoon());
    this.dialog.addEventListener("pointerdown", (event) => {
      if (!event.target.closest(".calendar-storm, .calendar-storm-details")) this.hideDetails();
    });
    this.dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.activeDate) {
        event.preventDefault();
        this.hideDetails();
      }
    });
    this.dialog.addEventListener("close", () => this.hideDetails());
    window.addEventListener("resize", () => this.positionDetails());
    this.dialog.addEventListener("scroll", () => this.positionDetails(), { passive: true });
  }

  icon(type) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("storm-icon");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(svg.namespaceURI, "use");
    use.setAttribute("href", `#storm-icon-${type}`);
    svg.append(use);
    return svg;
  }

  setRange(from, to) {
    if (this.range?.from !== from || this.range?.to !== to) {
      this.hideDetails();
      this.range = { from, to, nextRequest: 0 };
      this.stormsByDate.clear();
      this.status.textContent = "";
    }
    this.renderMarkers();
    this.refresh();
  }

  async refresh() {
    const range = this.range;
    if (!this.dialog.open || !range || range.pending || Date.now() < range.nextRequest) return;
    range.pending = true;
    try {
      const query = new URLSearchParams({ from: range.from, to: range.to });
      const result = await this.api(`/api/admin/storms?${query}`);
      if (this.range !== range) return;
      const partial = result.coverageStart && range.from < result.coverageStart;
      range.nextRequest = Date.now() + (result.status === "ready" && !partial ? 60_000 : 10_000);
      this.status.textContent = result.status === "loading" ? "Loading historical storms…"
        : result.status === "unavailable" ? "Historical storm data is temporarily unavailable."
          : partial ? `Storm records currently available from ${this.dateFormat.format(new Date(result.coverageStart))}.` : "";
      const stormsByDate = new Map();
      for (const storm of result.storms) {
        if (!stormsByDate.has(storm.date)) stormsByDate.set(storm.date, []);
        stormsByDate.get(storm.date).push(storm);
      }
      this.stormsByDate = stormsByDate;
      this.renderMarkers();
    } catch {
      if (this.range === range) this.status.textContent = "Couldn’t refresh historical storms.";
      range.nextRequest = Date.now() + 60_000;
    } finally {
      range.pending = false;
    }
  }

  renderMarkers() {
    for (const cell of this.grid.children) {
      const date = cell.firstElementChild.dataset.date;
      const storms = this.stormsByDate.get(date);
      const previous = cell.querySelector(".calendar-storm");
      cell.classList.toggle("has-storm", Boolean(storms));
      if (!storms) {
        if (previous === document.activeElement) cell.firstElementChild.focus();
        previous?.remove();
        continue;
      }
      const signature = JSON.stringify(storms);
      if (previous?.dataset.signature === signature) continue;
      const marker = document.createElement("button");
      marker.type = "button";
      marker.className = "calendar-storm";
      marker.dataset.stormDate = date;
      marker.dataset.signature = signature;
      marker.setAttribute("aria-controls", this.panel.id);
      marker.setAttribute("aria-expanded", "false");
      marker.setAttribute("aria-label", `${this.dateFormat.format(new Date(date))}, ${storms.length === 1 ? this.stormName(storms[0]) : `${storms.length} historical storms`}`);
      marker.append(this.icon(storms.length === 1 ? storms[0].type : "multiple"));
      marker.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "touch" && (!this.pinned || this.activeDate === date)) this.showDetails(date);
      });
      marker.addEventListener("pointerleave", () => this.dismissSoon());
      marker.addEventListener("focus", () => {
        if (marker.matches(":focus-visible")) this.showDetails(date, this.pinned && this.activeDate === date);
      });
      marker.addEventListener("blur", () => {
        if (!this.pinned && this.activeDate === date) this.dismissSoon();
      });
      marker.addEventListener("click", () => {
        if (this.activeDate === date && this.pinned) this.hideDetails();
        else this.showDetails(date, true);
      });
      if (previous) {
        const hadFocus = previous === document.activeElement;
        previous.replaceWith(marker);
        if (hadFocus) marker.focus();
      } else {
        cell.append(marker);
      }
    }
    if (this.activeDate) this.showDetails(this.activeDate, this.pinned);
  }

  stormName(storm) {
    const type = storm.type[0].toUpperCase() + storm.type.slice(1);
    const name = storm.name?.toLowerCase().replace(/(^|[\s(-])\p{L}/gu, (part) => part.toUpperCase());
    return name ? `${type} ${name}` : `Unnamed ${storm.type}`;
  }

  marker(date) {
    return date && this.grid.querySelector(`[data-storm-date="${date}"]`);
  }

  showDetails(date, pinned = this.pinned) {
    const storms = this.stormsByDate.get(date);
    const marker = this.marker(date);
    if (!storms || !marker) return this.hideDetails();
    clearTimeout(this.dismissTimer);
    const previous = this.marker(this.activeDate);
    if (previous !== marker) previous?.setAttribute("aria-expanded", "false");
    previous?.removeAttribute("aria-describedby");
    this.activeDate = date;
    this.pinned = pinned;
    marker.setAttribute("aria-expanded", "true");
    marker.setAttribute("aria-describedby", this.panel.id);
    const signature = marker.dataset.signature;
    if (this.panel.dataset.signature !== signature) {
      this.panel.replaceChildren(...storms.map((storm) => {
        const entry = document.createElement("div");
        entry.className = "storm-detail";
        const text = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = this.stormName(storm);
        const location = document.createElement("small");
        location.textContent = storm.landfall ? `Landfall · ${storm.location}` : storm.location;
        const duration = document.createElement("small");
        duration.textContent = `${this.dateFormat.formatRange(new Date(storm.start), new Date(storm.end))} UTC`;
        text.append(name, location, duration);
        entry.append(this.icon(storm.type), text);
        return entry;
      }));
      this.panel.dataset.signature = signature;
    }
    this.panel.hidden = false;
    this.positionDetails();
  }

  positionDetails() {
    const marker = this.marker(this.activeDate);
    const container = this.panel.offsetParent;
    if (!marker || this.panel.hidden || !container) return;
    const anchor = marker.getBoundingClientRect();
    const frame = this.dialog.getBoundingClientRect();
    const calendar = container.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = this.panel;
    const gap = 6;
    const leftEdge = Math.max(8, frame.left + 8);
    const rightEdge = Math.min(document.documentElement.clientWidth, frame.right) - 8;
    const topEdge = Math.max(8, frame.top + 8);
    const bottomEdge = Math.min(document.documentElement.clientHeight, frame.bottom) - 8;
    if (anchor.bottom < frame.top || anchor.top > frame.bottom) return this.hideDetails();
    let left = anchor.left;
    let top = anchor.bottom + gap;
    if (anchor.right + gap + width <= rightEdge) {
      left = anchor.right + gap;
      top = anchor.top;
    } else if (anchor.left - gap - width >= leftEdge) {
      left = anchor.left - gap - width;
      top = anchor.top;
    } else if (top + height > bottomEdge) {
      top = anchor.top - gap - height;
    }
    this.panel.style.left = `${Math.max(leftEdge, Math.min(left, rightEdge - width)) - calendar.left}px`;
    this.panel.style.top = `${Math.max(topEdge, Math.min(top, bottomEdge - height)) - calendar.top}px`;
  }

  dismissSoon() {
    clearTimeout(this.dismissTimer);
    if (this.pinned) return;
    this.dismissTimer = setTimeout(() => {
      if (!this.marker(this.activeDate)?.matches(":focus-visible")) this.hideDetails();
    }, 150);
  }

  hideDetails() {
    clearTimeout(this.dismissTimer);
    const marker = this.marker(this.activeDate);
    marker?.setAttribute("aria-expanded", "false");
    marker?.removeAttribute("aria-describedby");
    this.panel.hidden = true;
    this.activeDate = null;
    this.pinned = false;
  }
}

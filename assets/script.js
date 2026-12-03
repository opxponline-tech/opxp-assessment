(function () {
  "use strict";

  var MAX_PHOTOS = 12;
  var MAX_PHOTO_BYTES = 8 * 1024 * 1024;
  var MAX_TOTAL_BYTES = 20 * 1024 * 1024;
  var ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
  var EXTENSION_TYPES = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    heic: "image/heic",
    heif: "image/heif",
  };

  var PROFESSIONAL_TYPES = ["cleanout", "estate_sale", "downsizing", "organizer"];

  var form = document.getElementById("assessment-form");
  if (!form) return;

  var submitterSelect = document.getElementById("submitter_type");
  var professionalFields = document.getElementById("professional-fields");
  var heirFields = document.getElementById("heir-fields");
  var photoInput = document.getElementById("photos");
  var choosePhotos = document.getElementById("choose-photos");
  var dropzone = document.getElementById("dropzone");
  var photoList = document.getElementById("photo-list");
  var photoToolbar = document.getElementById("photo-toolbar");
  var photoTotal = document.getElementById("photo-total");
  var uploadMeta = document.getElementById("upload-meta");
  var uploadStatus = document.getElementById("upload-status");
  var clearPhotos = document.getElementById("clear-photos");
  var submitButton = document.getElementById("submit-button");
  var formStatus = document.getElementById("form-status");
  var errorSummary = document.getElementById("error-summary");
  var errorList = document.getElementById("error-list");
  var successPanel = document.getElementById("success-panel");
  var newSubmission = document.getElementById("new-submission");
  var audienceNote = document.getElementById("audience-note");
  var description = document.getElementById("description");
  var descriptionCount = document.getElementById("description-count");
  var startedAtInput = document.getElementById("form_started_at");
  var navToggle = document.querySelector(".nav-toggle");
  var siteNav = document.getElementById("site-nav");

  var selectedFiles = [];
  var previewUrls = [];
  var submitting = false;

  var SUCCESS_MESSAGE = "Thank you. OPXP received your assessment request and photos. Most initial assessments are completed within one business day. We will contact you using the information provided if we need more evidence or if the collection appears suitable for a purchase offer.";
  var FAILURE_MESSAGE = "We could not submit the assessment. Your information and photos were not sent. Please try again, or contact us using the email or phone listed below.";

  function setStartedAt() {
    if (startedAtInput) startedAtInput.value = String(Date.now());
  }

  setStartedAt();

  /* UTM capture */
  try {
    var params = new URLSearchParams(window.location.search);
    var utmFields = document.querySelectorAll("[data-utm]");
    for (var i = 0; i < utmFields.length; i += 1) {
      var key = utmFields[i].getAttribute("data-utm");
      var value = params.get(key);
      if (value) utmFields[i].value = value.slice(0, 160);
    }
  } catch (error) {
    /* Ignore malformed query strings. */
  }

  /* Mobile navigation */
  function closeNav() {
    if (!siteNav || !navToggle) return;
    siteNav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.setAttribute("aria-label", "Open menu");
  }

  if (navToggle && siteNav) {
    navToggle.addEventListener("click", function () {
      var open = siteNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    siteNav.addEventListener("click", function (event) {
      if (event.target && event.target.tagName === "A") closeNav();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeNav();
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 860) closeNav();
    });
  }

  /* Conditional fields */
  function updateConditionalFields() {
    var value = submitterSelect ? submitterSelect.value : "";
    var isProfessional = PROFESSIONAL_TYPES.indexOf(value) !== -1;
    var isHeir = value === "heir";

    if (professionalFields) {
      professionalFields.hidden = !isProfessional;
      professionalFields.setAttribute("aria-hidden", isProfessional ? "false" : "true");
    }
    if (heirFields) {
      heirFields.hidden = !isHeir;
      heirFields.setAttribute("aria-hidden", isHeir ? "false" : "true");
    }
  }

  if (submitterSelect) {
    submitterSelect.addEventListener("change", updateConditionalFields);
  }
  updateConditionalFields();

  /* Audience selector */
  var audienceButtons = document.querySelectorAll("[data-submitter]");
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function applyAudience(button, scroll) {
    var submitter = button.getAttribute("data-submitter");
    var message = button.getAttribute("data-message");

    for (var j = 0; j < audienceButtons.length; j += 1) {
      audienceButtons[j].setAttribute("aria-pressed", audienceButtons[j] === button ? "true" : "false");
    }

    if (submitterSelect && submitter) {
      submitterSelect.value = submitter;
      updateConditionalFields();
      clearFieldError("submitter_type");
    }

    if (audienceNote && message) audienceNote.textContent = message;

    if (scroll) {
      var assessment = document.getElementById("assessment");
      if (assessment) {
        assessment.scrollIntoView({
          behavior: reducedMotion.matches ? "auto" : "smooth",
          block: "start",
        });
      }
      if (submitterSelect) {
        try {
          submitterSelect.focus({ preventScroll: true });
        } catch (error) {
          submitterSelect.focus();
        }
      }
    }
  }

  for (var b = 0; b < audienceButtons.length; b += 1) {
    audienceButtons[b].addEventListener("click", function () {
      applyAudience(this, true);
    });
  }

  /* Description counter */
  function updateDescriptionCount() {
    if (!description || !descriptionCount) return;
    descriptionCount.textContent = description.value.length + " / 5000";
  }

  if (description) {
    description.addEventListener("input", updateDescriptionCount);
    updateDescriptionCount();
  }

  /* Photo helpers */
  function fileKey(file) {
    return file.name + "|" + file.size + "|" + file.lastModified;
  }

  function extensionOf(name) {
    var dot = name.lastIndexOf(".");
    return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
  }

  function resolveType(file) {
    if (ALLOWED_TYPES.indexOf(file.type) !== -1) return file.type;
    var byExtension = EXTENSION_TYPES[extensionOf(file.name)];
    return byExtension || file.type;
  }

  function normalizeFile(file) {
    var type = resolveType(file);
    if (type && type !== file.type) {
      try {
        return new File([file], file.name, {
          type: type,
          lastModified: file.lastModified,
        });
      } catch (error) {
        return file;
      }
    }
    return file;
  }

  function totalBytes() {
    var sum = 0;
    for (var k = 0; k < selectedFiles.length; k += 1) sum += selectedFiles[k].size;
    return sum;
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function setUploadStatus(message, kind) {
    if (!uploadStatus) return;
    uploadStatus.textContent = message || "";
    uploadStatus.classList.remove("is-error", "is-ok");
    if (kind) uploadStatus.classList.add(kind);
  }

  function updateUploadSummary() {
    var count = selectedFiles.length;
    var bytes = totalBytes();
    if (uploadMeta) {
      uploadMeta.textContent = count + " of " + MAX_PHOTOS + " photos, " + formatBytes(bytes) + " of 20 MB";
    }
    if (photoTotal) {
      photoTotal.textContent = count + (count === 1 ? " photo selected" : " photos selected") + ", " + formatBytes(bytes) + " total";
    }
    if (photoToolbar) photoToolbar.hidden = count === 0;
    if (photoList) photoList.hidden = count === 0;
    clearFieldError("photos");
  }

  function makePlaceholder(name) {
    var placeholder = document.createElement("span");
    placeholder.className = "photo-placeholder";
    placeholder.textContent = "HEIC or preview unavailable: " + name;
    return placeholder;
  }

  function renderPhotos() {
    if (!photoList) return;
    photoList.textContent = "";

    for (var n = 0; n < previewUrls.length; n += 1) {
      URL.revokeObjectURL(previewUrls[n]);
    }
    previewUrls = [];

    for (var index = 0; index < selectedFiles.length; index += 1) {
      (function (file, position) {
        var item = document.createElement("li");
        item.className = "photo-item";

        var thumb = document.createElement("span");
        thumb.className = "photo-thumb";

        var ext = extensionOf(file.name);
        var canPreview = !(file.type === "image/heic" || file.type === "image/heif" || ext === "heic" || ext === "heif");

        if (canPreview) {
          var url = URL.createObjectURL(file);
          previewUrls.push(url);
          var img = document.createElement("img");
          img.src = url;
          img.alt = "";
          img.loading = "lazy";
          img.addEventListener("error", function () {
            thumb.textContent = "";
            thumb.appendChild(makePlaceholder(file.name));
          });
          thumb.appendChild(img);
        } else {
          thumb.appendChild(makePlaceholder(file.name));
        }

        var name = document.createElement("span");
        name.className = "photo-name";
        name.textContent = file.name;

        var size = document.createElement("span");
        size.className = "photo-size";
        size.textContent = formatBytes(file.size);

        var remove = document.createElement("button");
        remove.type = "button";
        remove.className = "photo-remove";
        remove.setAttribute("aria-label", "Remove " + file.name);
        remove.textContent = "\u00d7";
        remove.addEventListener("click", function () {
          removeFile(position);
        });

        item.appendChild(thumb);
        item.appendChild(name);
        item.appendChild(size);
        item.appendChild(remove);
        photoList.appendChild(item);
      })(selectedFiles[index], index);
    }

    updateUploadSummary();
  }

  function removeFile(index) {
    if (index < 0 || index >= selectedFiles.length) return;
    var removed = selectedFiles[index];
    selectedFiles.splice(index, 1);
    renderPhotos();
    setUploadStatus("Removed " + removed.name + ".", "ok");
    if (photoList) photoList.focus();
  }

  function addFiles(fileList) {
    var incoming = Array.prototype.slice.call(fileList || []);
    if (!incoming.length) return;

    var added = 0;
    var problems = [];

    for (var index = 0; index < incoming.length; index += 1) {
      var file = normalizeFile(incoming[index]);
      var type = resolveType(file);

      if (ALLOWED_TYPES.indexOf(type) === -1) {
        problems.push(file.name + " is not a supported image. Use JPEG, PNG, WebP, HEIC, or HEIF.");
        continue;
      }

      if (file.size > MAX_PHOTO_BYTES) {
        problems.push(file.name + " is larger than 8 MB.");
        continue;
      }

      if (selectedFiles.length >= MAX_PHOTOS) {
        problems.push("You have reached the upload limit. Send the most useful photos here, or contact us using the email or phone listed below for a larger collection.");
        break;
      }

      var key = fileKey(file);
      var duplicate = false;
      for (var s = 0; s < selectedFiles.length; s += 1) {
        if (fileKey(selectedFiles[s]) === key) {
          duplicate = true;
          break;
        }
      }
      if (duplicate) {
        problems.push(file.name + " is already in the list.");
        continue;
      }

      if (totalBytes() + file.size > MAX_TOTAL_BYTES) {
        problems.push("Adding " + file.name + " would bring the total above 20 MB.");
        continue;
      }

      selectedFiles.push(file);
      added += 1;
    }

    renderPhotos();

    if (problems.length) {
      setUploadStatus(problems[0], "error");
    } else if (added > 0) {
      setUploadStatus(added + (added === 1 ? " photo added." : " photos added."), "ok");
    }
  }

  if (choosePhotos && photoInput) {
    choosePhotos.addEventListener("click", function () {
      photoInput.click();
    });
  }

  if (photoInput) {
    photoInput.addEventListener("change", function () {
      addFiles(photoInput.files);
      photoInput.value = "";
    });
  }

  if (dropzone) {
    ["dragenter", "dragover"].forEach(function (type) {
      dropzone.addEventListener(type, function (event) {
        event.preventDefault();
        dropzone.classList.add("is-dragover");
      });
    });
    ["dragleave", "drop"].forEach(function (type) {
      dropzone.addEventListener(type, function (event) {
        event.preventDefault();
        if (type === "dragleave" && dropzone.contains(event.relatedTarget)) return;
        dropzone.classList.remove("is-dragover");
      });
    });
    dropzone.addEventListener("drop", function (event) {
      if (event.dataTransfer && event.dataTransfer.files) {
        addFiles(event.dataTransfer.files);
      }
    });
  }

  if (clearPhotos) {
    clearPhotos.addEventListener("click", function () {
      selectedFiles = [];
      renderPhotos();
      setUploadStatus("All photos cleared.", "ok");
      if (choosePhotos) choosePhotos.focus();
    });
  }

  renderPhotos();

  /* Validation */
  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var ZIP_PATTERN = /^\d{5}(-\d{4})?$/;

  function fieldId(name) {
    return name + "-error";
  }

  function clearFieldError(name) {
    var errorElement = document.getElementById(fieldId(name));
    if (errorElement) {
      errorElement.textContent = "";
      errorElement.hidden = true;
    }
    var controls = form.querySelectorAll('[name="' + name + '"]');
    for (var c = 0; c < controls.length; c += 1) {
      controls[c].removeAttribute("aria-invalid");
    }
  }

  function clearAllErrors() {
    var errors = form.querySelectorAll(".field-error");
    for (var e = 0; e < errors.length; e += 1) {
      errors[e].textContent = "";
      errors[e].hidden = true;
    }
    var invalid = form.querySelectorAll('[aria-invalid="true"]');
    for (var a = 0; a < invalid.length; a += 1) invalid[a].removeAttribute("aria-invalid");
    if (errorSummary) errorSummary.hidden = true;
    if (errorList) errorList.textContent = "";
  }

  function isHidden(element) {
    return !element || element.hidden || element.closest("[hidden]") !== null;
  }

  function valueOf(name) {
    var element = form.elements.namedItem(name);
    if (!element) return "";
    if (element instanceof RadioNodeList) return element.value;
    if (typeof element.value === "string") return element.value;
    return "";
  }

  function validateForm() {
    var errors = {};
    var order = [];

    function add(name, message) {
      if (!errors[name]) {
        errors[name] = message;
        order.push(name);
      }
    }

    function requireValue(name, message) {
      if (!String(valueOf(name)).trim()) add(name, message);
    }

    function requireRadio(name, message) {
      var value = valueOf(name);
      if (!value) add(name, message);
    }

    var submitter = valueOf("submitter_type");
    if (!submitter) add("submitter_type", "Select who is submitting this assessment.");

    requireValue("name", "Enter your name.");

    var email = String(valueOf("email")).trim();
    if (!email) add("email", "Enter an email address.");
    else if (!EMAIL_PATTERN.test(email)) add("email", "Enter a valid email address.");

    var phone = String(valueOf("phone")).trim();
    var phoneDigits = phone.replace(/\D/g, "");
    if (!phone) add("phone", "Enter a phone number.");
    else if (phoneDigits.length < 7 || phoneDigits.length > 15) add("phone", "Enter a valid phone number.");

    var zip = String(valueOf("zip")).trim();
    if (!zip) add("zip", "Enter a ZIP code.");
    else if (!ZIP_PATTERN.test(zip)) add("zip", "Enter a valid US ZIP code, such as 21201 or 21201-1234.");

    var deadline = String(valueOf("deadline")).trim();
    if (!deadline) {
      add("deadline", "Enter the date you need an answer by.");
    } else {
      var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(deadline);
      var validDate = false;
      if (match) {
        var date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
        validDate = date.getUTCFullYear() === Number(match[1]) &&
          date.getUTCMonth() === Number(match[2]) - 1 &&
          date.getUTCDate() === Number(match[3]);
      }
      if (!validDate) add("deadline", "Enter a valid date.");
    }

    var checkedCategories = form.querySelectorAll('input[name="card_categories"]:checked');
    if (checkedCategories.length === 0) add("card_categories", "Select at least one card category.");

    requireRadio("quantity", "Select an approximate number of cards.");

    var containerCount = String(valueOf("container_count")).trim();
    if (containerCount && !/^\d{1,3}$/.test(containerCount)) {
      add("container_count", "Enter a whole number of containers.");
    }

    requireRadio("organization", "Select how organized the collection is.");
    requireRadio("desired_outcome", "Select what you are hoping for.");

    if (!String(valueOf("description")).trim()) add("description", "Tell us a little about the collection.");

    if (PROFESSIONAL_TYPES.indexOf(submitter) !== -1) {
      requireRadio("owner_availability", "Select whether the owner is available.");
      requireRadio("business_contact", "Select how communication should be handled.");
    }

    if (submitter === "heir") {
      requireRadio("relationship", "Select your relationship to the owner.");
      requireRadio("authorization_status", "Select your authorization status.");
    }

    if (selectedFiles.length === 0) {
      add("photos", "Add at least one photo of the collection.");
    } else if (selectedFiles.length > MAX_PHOTOS) {
      add("photos", "Add no more than 12 photos.");
    } else {
      var total = 0;
      for (var p = 0; p < selectedFiles.length; p += 1) {
        if (selectedFiles[p].size > MAX_PHOTO_BYTES) add("photos", "Each photo must be 8 MB or smaller.");
        total += selectedFiles[p].size;
      }
      if (total > MAX_TOTAL_BYTES) add("photos", "The photos total more than 20 MB. Remove a few and try again.");
    }

    var authorization = document.getElementById("authorization");
    if (authorization && !authorization.checked) {
      add("authorization", "Confirm that you are the owner, authorized seller, or assisting the owner.");
    }

    var contactPermission = document.getElementById("contact_permission");
    if (contactPermission && !contactPermission.checked) {
      add("contact_permission", "Confirm that OPXP may contact you about this assessment.");
    }

    return { errors: errors, order: order };
  }

  function showErrors(errors, order) {
    clearAllErrors();
    var messages = [];
    var seen = {};

    for (var i = 0; i < order.length; i += 1) {
      var name = order[i];
      var message = errors[name];
      if (!message || seen[name]) continue;
      seen[name] = true;

      var errorElement = document.getElementById(fieldId(name));
      if (errorElement) {
        errorElement.textContent = message;
        errorElement.hidden = false;
      }

      var controls = form.querySelectorAll('[name="' + name + '"]');
      for (var c = 0; c < controls.length; c += 1) {
        controls[c].setAttribute("aria-invalid", "true");
        if (errorElement) {
          var described = controls[c].getAttribute("aria-describedby") || "";
          if (described.indexOf(errorElement.id) === -1) {
            controls[c].setAttribute("aria-describedby", (described + " " + errorElement.id).trim());
          }
        }
      }

      if (name !== "form") {
        messages.push({ text: message, anchor: fieldId(name) });
      }
    }

    if (errorList && errorSummary) {
      errorList.textContent = "";
      for (var m = 0; m < messages.length; m += 1) {
        var item = document.createElement("li");
        if (messages[m].anchor) {
          var link = document.createElement("a");
          link.href = "#" + messages[m].anchor;
          link.textContent = messages[m].text;
          item.appendChild(link);
        } else {
          item.textContent = messages[m].text;
        }
        errorList.appendChild(item);
      }
      errorSummary.hidden = messages.length === 0;
      if (messages.length) {
        errorSummary.focus();
      }
    }
  }

  function serverFieldName(name) {
    var map = {
      submitterType: "submitter_type",
      cardCategories: "card_categories",
      containerCount: "container_count",
      containerFill: "container_fill",
      desiredOutcome: "desired_outcome",
      ownerAvailability: "owner_availability",
      businessContact: "business_contact",
      authorizationStatus: "authorization_status",
      contactPermission: "contact_permission",
    };
    return map[name] || name;
  }

  function showServerErrors(serverErrors) {
    var errors = {};
    var order = [];
    for (var key in serverErrors) {
      if (!Object.prototype.hasOwnProperty.call(serverErrors, key)) continue;
      var name = serverFieldName(key);
      errors[name] = serverErrors[key];
      order.push(name);
    }
    showErrors(errors, order);
  }

  /* Clear an inline error when the user edits that field */
  form.addEventListener("input", function (event) {
    var target = event.target;
    if (target && target.name) clearFieldError(target.name);
  });

  form.addEventListener("change", function (event) {
    var target = event.target;
    if (target && target.name) clearFieldError(target.name);
  });

  /* Submission */
  function setSubmitting(value) {
    submitting = value;
    if (!submitButton) return;
    submitButton.disabled = value;
    submitButton.classList.toggle("is-busy", value);
    submitButton.textContent = value ? "Submitting assessment..." : "Request a Free Assessment";
  }

  function clearPhotosAndPreviews() {
    selectedFiles = [];
    renderPhotos();
    setUploadStatus("");
    if (photoInput) photoInput.value = "";
  }

  function resetForAnotherSubmission() {
    form.reset();
    clearPhotosAndPreviews();
    clearAllErrors();
    if (formStatus) {
      formStatus.textContent = "";
      formStatus.classList.remove("is-error", "is-success");
    }
    setStartedAt();
    updateDescriptionCount();
    updateConditionalFields();
    for (var j = 0; j < audienceButtons.length; j += 1) {
      audienceButtons[j].setAttribute("aria-pressed", "false");
    }
    if (audienceNote) audienceNote.textContent = "Choose the option closest to your situation, or go straight to the form.";
    if (successPanel) successPanel.hidden = true;
    form.hidden = false;
    var heading = document.getElementById("assessment-title");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus();
    }
  }

  if (newSubmission) {
    newSubmission.addEventListener("click", resetForAnotherSubmission);
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (submitting) return;

    var validation = validateForm();
    if (validation.order.length > 0) {
      showErrors(validation.errors, validation.order);
      if (formStatus) {
        formStatus.textContent = "";
        formStatus.classList.remove("is-error", "is-success");
      }
      return;
    }

    clearAllErrors();
    if (formStatus) {
      formStatus.textContent = "Submitting your assessment and photos...";
      formStatus.classList.remove("is-error", "is-success");
      formStatus.classList.add("is-success");
    }
    setSubmitting(true);

    var data = new FormData(form);
    data.delete("photos");
    for (var i = 0; i < selectedFiles.length; i += 1) {
      data.append("photos", selectedFiles[i], selectedFiles[i].name);
    }

    fetch(form.action, {
      method: "POST",
      body: data,
      headers: { Accept: "application/json" },
      credentials: "same-origin",
    })
      .then(function (response) {
        return response.json().catch(function () {
          return { ok: false, message: FAILURE_MESSAGE };
        }).then(function (body) {
          return { response: response, body: body };
        });
      })
      .then(function (result) {
        var body = result.body || {};
        if (result.response.ok && body.ok) {
          if (formStatus) {
            formStatus.textContent = "";
            formStatus.classList.remove("is-error", "is-success");
          }
          form.hidden = true;
          if (successPanel) {
            successPanel.hidden = false;
            successPanel.focus();
          }
          form.reset();
          clearPhotosAndPreviews();
          setStartedAt();
          if (descriptionCount) descriptionCount.textContent = "0 / 5000";
          for (var j = 0; j < audienceButtons.length; j += 1) {
            audienceButtons[j].setAttribute("aria-pressed", "false");
          }
          setSubmitting(false);
          return;
        }

        if (body.errors && typeof body.errors === "object" && !Array.isArray(body.errors)) {
          showServerErrors(body.errors);
          if (formStatus) {
            formStatus.textContent = body.message || FAILURE_MESSAGE;
            formStatus.classList.remove("is-success");
            formStatus.classList.add("is-error");
          }
        } else {
          if (formStatus) {
            formStatus.textContent = body.message || FAILURE_MESSAGE;
            formStatus.classList.remove("is-success");
            formStatus.classList.add("is-error");
          }
        }
        setSubmitting(false);
      })
      .catch(function () {
        if (formStatus) {
          formStatus.textContent = FAILURE_MESSAGE;
          formStatus.classList.remove("is-success");
          formStatus.classList.add("is-error");
        }
        setSubmitting(false);
      });
  });
})();

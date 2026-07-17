(() => {
  const JOBS = window.HML_JOBS || {};
  const QUESTIONS = window.HML_QUESTIONS || {};
  const CONFIG = window.HML_CONFIG || {};
  const BASE = window.HML_SITE_BASE || "";
  const $ = (selector) => document.querySelector(selector);

  const OFF_TOPIC_MESSAGE =
    "I’m only here to help with Handy-Man London jobs and estimates. Tell me what needs repairing, fitting, assembling or replacing at the property.";

  function newState() {
    return {
      stage: "description",
      description: "",
      pendingDescription: "",
      pendingAppend: false,
      pendingClarifications: [],
      pendingQuestion: "",
      pendingOptions: [],
      jobs: [],
      queue: [],
      questionIndex: 0,
      current: null,
      common: {},
      estimate: null,
      aiOnline: null,
      session: crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now()),
      history: [],
      quoteReference: makeQuoteReference()
    };
  }

  let state = newState();

  const skipPerJob = new Set(["access", "parking", "urgency", "supply"]);

  const commonQuestions = [
    {
      id: "moreJobs",
      scope: "common",
      label: "Is there anything else you would like done during the same visit?",
      options: [
        ["no", "No, that is everything"],
        ["yes", "Yes, add another job"]
      ]
    },
    {
      id: "postcode",
      scope: "common",
      label: "What is the postcode for the job?",
      type: "text",
      placeholder: "For example: SW6 4XX"
    },
    {
      id: "access",
      scope: "common",
      label: "How will access to the property work?",
      options: [
        ["present", "I will be present"],
        ["tenant", "Tenant access"],
        ["concierge", "Concierge or keys"],
        ["vacant", "Vacant property"],
        ["unknown", "Not sure yet"]
      ]
    },
    {
      id: "parking",
      scope: "common",
      label: "What parking is available near the property?",
      options: [
        ["private", "Private space"],
        ["permit", "Visitor permit"],
        ["paid", "Paid street parking"],
        ["loading", "Loading nearby"],
        ["unknown", "Not sure"]
      ]
    },
    {
      id: "urgency",
      scope: "common",
      label: "When would you like the work completed?",
      options: [
        ["standard", "I am flexible"],
        ["soon", "Within the next few days"],
        ["urgent", "Urgent review"]
      ]
    }
  ];

  document.addEventListener("DOMContentLoaded", () => {
    if (!$("#survey-form")) return;

    $("#survey-form").addEventListener("submit", submitTurn);
    $("#survey-restart").addEventListener("click", () => reset(true));
    $("#survey-add-job").addEventListener("click", startAddJob);
    $("#survey-book").addEventListener("click", saveForQuote);
    $("#survey-quote")?.addEventListener("click", saveForQuote);

    const params = new URLSearchParams(location.search);
    const description = params.get("description");
    const job = params.get("job");
    const postcode = params.get("postcode");

    if (postcode) {
      state.common.postcode = postcode.toUpperCase();
    }

    if (job && JOBS[job]) {
      state.jobs = [{ id: job, qty: 1, answers: {}, materials: {} }];
      state.description = JOBS[job].name;
      prepareQueue();
      state.stage = "questions";
      assistant(
        `I have added “${JOBS[job].name}”. I will ask the details needed to estimate it.`
      );
      askCurrent();
    } else if (description) {
      $("#survey-input").value = description;
      setTimeout(() => $("#survey-form").requestSubmit(), 100);
    }

    updateSummary();
  });

  function record(role, text) {
    const clean = String(text || "").trim();
    if (!clean) return;
    state.history.push(`${role}: ${clean}`);
    state.history = state.history.slice(-20);
  }

  function reset(confirmFirst = false) {
    if (confirmFirst && !confirm("Start the estimate again?")) return;

    state = newState();
    $("#survey-chat").innerHTML = "";
    $("#survey-final-actions").classList.add("hidden");
    $("#survey-input").disabled = false;
    $("#survey-send").disabled = false;

    assistant(
      "Hi. Tell me everything you would like done. You can include several unrelated jobs in one message."
    );
    setPrompt(
      "What needs doing?",
      "For example: fit two shelves, replace a kitchen tap and adjust a sticking door"
    );
    updateSummary();
  }

  async function submitTurn(event) {
    event.preventDefault();

    const input = $("#survey-input");
    const raw = input.value.trim();
    if (!raw) return;

    input.value = "";
    disable(true);
    user(raw);

    try {
      if (state.stage === "clarify-primary") {
        await classify(
          state.pendingDescription,
          state.pendingAppend,
          raw,
          false
        );
      } else if (state.stage === "clarify-interrupt") {
        await classify(
          state.pendingDescription,
          true,
          raw,
          true
        );
      } else if (
        state.stage === "description" ||
        state.stage === "addJob"
      ) {
        await classify(raw, state.stage === "addJob", "", false);
      } else if (state.stage === "questions") {
        await answerQuestion(raw);
      }
    } catch (error) {
      console.error(error);
      assistant(
        "I could not process that answer. Please try again or choose one of the options below."
      );
    } finally {
      disable(false);
    }
  }

  async function classify(
    description,
    append,
    clarificationAnswer = "",
    interrupt = false
  ) {
    setStatus("Understanding what you need…");

    let result = null;

    try {
      result = await api({
        action: "start",
        description,
        clarificationHistory: state.pendingClarifications,
        clarificationAnswer,
        existingJobs: append
          ? state.jobs.map((job) => ({
              id: job.id,
              quantity: job.qty,
              answers: job.answers,
              materials: job.materials || {}
            }))
          : [],
        catalogue: catalogueForApi(),
        history: state.history,
        session: state.session
      });
      state.aiOnline = true;
    } catch (error) {
      console.error(error);
      state.aiOnline = false;
    }

    if (result?.status === "meta" || result?.status === "off_topic") {
      assistant(result.assistantMessage || OFF_TOPIC_MESSAGE);
      restoreCurrentPrompt(interrupt);
      setMode(state.aiOnline ? "Live AI connected" : "Guided survey mode");
      return;
    }

    if (
      result?.status === "clarify" ||
      result?.status === "service_limit"
    ) {
      state.pendingDescription = description;
      state.pendingAppend = append;
      if (clarificationAnswer) {
        state.pendingClarifications.push(clarificationAnswer);
        state.pendingClarifications = state.pendingClarifications.slice(-10);
      }
      state.pendingQuestion =
        result.clarificationQuestion ||
        "Could you tell me a little more about the job?";
      state.pendingOptions = Array.isArray(result.clarificationOptions)
        ? result.clarificationOptions
        : [];
      state.stage = interrupt ? "clarify-interrupt" : "clarify-primary";

      if (result?.status === "service_limit" && result.assistantMessage) {
        assistant(result.assistantMessage);
      }
      setPrompt(state.pendingQuestion, "Type your answer");
      renderTextOptions(state.pendingOptions);
      setMode(state.aiOnline ? "Live AI connected" : "Guided survey mode");
      updateSummary();
      return;
    }

    let found = [];

    if (result && Array.isArray(result.jobs)) {
      found = result.jobs
        .filter((item) => JOBS[item.id])
        .map((item) => jobFromAiItem(item));
    }

    if (!found.length && !state.aiOnline) {
      found = ruleMatch(
        [description, ...state.pendingClarifications, clarificationAnswer]
          .filter(Boolean)
          .join(" ")
      ).map((id) => ({ id, qty: 1, answers: {}, materials: {} }));
    }

    if (!found.length) {
      state.pendingDescription = description;
      state.pendingAppend = append;
      if (clarificationAnswer) {
        state.pendingClarifications.push(clarificationAnswer);
      }
      state.pendingClarifications = state.pendingClarifications.slice(-10);
      state.pendingQuestion = fallbackClarification(description);
      state.pendingOptions = [];
      state.stage = interrupt ? "clarify-interrupt" : "clarify-primary";

      assistant("I need a little more detail before I add that to the estimate.");
      setPrompt(
        state.pendingQuestion,
        "Describe the problem or the work required"
      );
      updateSummary();
      return;
    }

    const combinedDescription = [
      description,
      ...state.pendingClarifications,
      clarificationAnswer
    ]
      .filter(Boolean)
      .join(" | ");

    if (found.length === 1) {
      applyTextPrefill(found[0], combinedDescription);
    }

    clearPending();

    if (append) {
      mergeJobs(found);
      state.description +=
        (state.description ? " | " : "") + combinedDescription;
    } else {
      state.jobs = found;
      state.description = combinedDescription;
    }

    await hydrateCapturedProductLinks();

    const addedNames = found
      .map((row) => JOBS[row.id]?.name)
      .filter(Boolean);
    assistant(
      addedNames.length === 1
        ? `I’ve added “${addedNames[0]}” and kept the details you already supplied.`
        : `I’ve added ${addedNames.length} jobs and kept the details you already supplied.`
    );

    if (result?.status === "unsafe") {
      assistant(
        "Please make the area safe and arrange the appropriate qualified assessment before anyone attempts normal repair work.",
        "warning"
      );
    }

    prepareQueue();
    state.stage = "questions";
    askCurrent();
    updateSummary();
    setMode(state.aiOnline ? "Live AI connected" : "Guided survey mode");
  }

  async function answerQuestion(raw) {
    const question = state.current;
    if (!question) return;

    let value = raw;
    let label = raw;

    const selectedOption = (question.options || []).find(
      ([optionValue, optionLabel]) =>
        raw === optionValue || raw.toLowerCase() === optionLabel.toLowerCase()
    );

    if (selectedOption) {
      value = selectedOption[0];
      label = selectedOption[1];
    }

    if (question.scope === "material" && question.id === "productUrl") {
      const directUrl = urlsFromText(raw).pop() || "";
      const rememberedUrl = /(?:already|just|previously)\s+(?:sent|shared|pasted)|sent\s+(?:it|the link)/i.test(raw)
        ? latestUrl()
        : "";
      await readProductLink(directUrl || rememberedUrl || raw, question);
      return;
    }

    const next = state.queue[state.questionIndex + 1] || null;
    const currentJob =
      question.scope === "job" || question.scope === "material"
        ? state.jobs.find((job) => job.id === question.jobId)
        : null;

    let result = null;

    try {
      result = await api({
        action: "turn",
        description: state.description,
        jobs: state.jobs.map((job) => ({
          id: job.id,
          quantity: job.qty,
          answers: job.answers,
          materials: job.materials || {}
        })),
        currentJob: currentJob
          ? {
              id: currentJob.id,
              name: JOBS[currentJob.id]?.name || currentJob.id,
              materials: currentJob.materials || {}
            }
          : null,
        question: {
          id: question.id,
          label: question.label,
          options: question.options || []
        },
        answer: label,
        nextQuestion: next
          ? {
              id: next.id,
              label: next.label,
              options: next.options || []
            }
          : null,
        catalogue: catalogueForApi(),
        history: state.history,
        session: state.session
      });
      state.aiOnline = true;
    } catch (error) {
      console.error(error);
      state.aiOnline = false;
    }

    if (result?.status === "meta" || result?.status === "off_topic") {
      assistant(result.assistantMessage || OFF_TOPIC_MESSAGE);
      assistant(result.nextQuestionText || question.label);
      setQuestionInput(question);
      setMode(state.aiOnline ? "Live AI connected" : "Guided survey mode");
      return;
    }

    if (result?.status === "new_job_clarify") {
      state.pendingDescription = raw;
      state.pendingAppend = true;
      state.pendingClarifications = [];
      state.pendingQuestion =
        result.clarificationQuestion ||
        "Could you tell me a little more about that additional job?";
      state.pendingOptions = Array.isArray(result.clarificationOptions)
        ? result.clarificationOptions
        : [];
      state.stage = "clarify-interrupt";

      setPrompt(state.pendingQuestion, "Type your answer");
      renderTextOptions(state.pendingOptions);
      setMode(state.aiOnline ? "Live AI connected" : "Guided survey mode");
      return;
    }

    if (result?.status === "new_job_ready") {
      const newJobs = (result.jobs || [])
        .filter((item) => JOBS[item.id])
        .map((item) => jobFromAiItem(item));

      if (newJobs.length) {
        if (newJobs.length === 1) applyTextPrefill(newJobs[0], raw);
        mergeJobs(newJobs);
        state.description += (state.description ? " | " : "") + raw;
        await hydrateCapturedProductLinks();
        assistant("I’ve added that additional job to the same visit.");
        prepareQueue();
        state.stage = "questions";
        askCurrent();
        updateSummary();
        setMode(state.aiOnline ? "Live AI connected" : "Guided survey mode");
        return;
      }
    }

    if (result?.status === "job_correction") {
      const removeIds = Array.isArray(result.removeJobIds)
        ? result.removeJobIds
        : [];

      if (removeIds.length) {
        state.jobs = state.jobs.filter((job) => !removeIds.includes(job.id));
      }

      assistant(
        result.assistantMessage ||
          "I have corrected the job list. Tell me what you would like help with instead."
      );

      if (!state.jobs.length) {
        state.stage = "description";
        state.queue = [];
        state.current = null;
        setPrompt(
          "What needs doing?",
          "Describe the repair, fitting or assembly job"
        );
      } else {
        prepareQueue();
        state.stage = "questions";
        askCurrent();
      }

      updateSummary();
      return;
    }

    if (result?.status === "clarify") {
      assistant(result.nextQuestionText || question.label);
      setQuestionInput(question);
      if (result.clarificationOptions?.length) {
        renderTextOptions(result.clarificationOptions);
      }
      setMode(state.aiOnline ? "Live AI connected" : "Guided survey mode");
      return;
    }

    if (result?.status === "unsafe") {
      if (result.warning) {
        assistant(result.warning, "warning");
      } else {
        assistant(
          result.assistantMessage ||
            "Please make the area safe and arrange the appropriate qualified assessment before continuing.",
          "warning"
        );
      }

      if (!result.normalizedValue) {
        assistant(result.nextQuestionText || question.label);
        setQuestionInput(question);
        return;
      }
    }

    if (result?.normalizedValue) {
      value = result.normalizedValue;
      const normalizedOption = (question.options || []).find(
        ([optionValue]) => optionValue === value
      );
      if (normalizedOption) label = normalizedOption[1];
    }

    storeAnswer(question, value, label);

    if (
      question.scope === "material" &&
      question.id === "source" &&
      value === "product_link"
    ) {
      const row = state.jobs.find((job) => job.id === question.jobId);
      const rememberedUrl = latestUrl();
      if (row && rememberedUrl && !row.materials?.productUrl) {
        row.materials = row.materials || {};
        row.materials.productUrl = rememberedUrl;
        await hydrateCapturedProductLinks();
      }
    }

    if (question.id === "moreJobs" && value === "yes") {
      assistant(
        result?.assistantMessage ||
          "Of course. Describe the additional job or jobs."
      );
      state.stage = "addJob";
      setPrompt("What else needs doing?", "Describe the additional work");
      renderOptions([]);
      updateSummary();
      return;
    }

    prepareQueue();
    state.stage = "questions";

    if (state.current) {
      assistant(state.current.label);
      setQuestionInput(state.current);
    } else {
      finishSurvey();
    }

    updateSummary();
    setMode(state.aiOnline ? "Live AI connected" : "Guided survey mode");
  }

  function catalogueForApi() {
    return Object.values(JOBS).map((job) => ({
      id: job.id,
      name: job.name,
      aliases: Array.isArray(job.aliases) ? job.aliases : [],
      questions: Array.isArray(job.questions) ? job.questions : [],
      requiresProduct: Boolean(job.requiresProduct),
      electrical: Boolean(job.electrical),
      specialistReview: Boolean(job.specialistReview)
    }));
  }

  function sameMessage(left, right) {
    const normalise = (value) =>
      String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
    const a = normalise(left);
    const b = normalise(right);
    return Boolean(a && b && a === b);
  }

  function capturedPairs(value, allowedKeys) {
    const output = {};
    const allowed = new Set(allowedKeys || []);

    if (Array.isArray(value)) {
      for (const item of value) {
        const key = String(item?.key || "").trim();
        const captured = String(item?.value ?? "").trim();
        if (key && captured && allowed.has(key)) output[key] = captured;
      }
      return output;
    }

    if (value && typeof value === "object") {
      for (const [key, captured] of Object.entries(value)) {
        if (allowed.has(key) && String(captured ?? "").trim()) {
          output[key] = String(captured).trim();
        }
      }
    }

    return output;
  }

  function jobFromAiItem(item) {
    const job = JOBS[item.id] || {};
    const qty = clampQty(item.quantity);
    const answers = capturedPairs(item.answers, job.questions || []);
    const materials = capturedPairs(item.materials, [
      "source",
      "productUrl",
      "productName"
    ]);

    if (item.quantityConfirmed) answers.quantity = String(qty);

    if (materials.source === "customer") materials.source = "owned";
    if (["business", "advice"].includes(materials.source)) {
      materials.source = "product_link";
    }

    return {
      id: item.id,
      qty,
      answers,
      materials
    };
  }

  function urlsFromText(text) {
    return (String(text || "").match(/https?:\/\/[^\s<>"']+/gi) || [])
      .map((url) => url.replace(/[),.;]+$/g, ""));
  }

  function latestUrl() {
    const urls = urlsFromText([
      state.description,
      state.pendingDescription,
      ...state.pendingClarifications,
      ...state.history
    ].join(" "));
    return urls.length ? urls[urls.length - 1] : "";
  }

  function applyTextPrefill(row, text) {
    const job = JOBS[row.id] || {};
    const lower = String(text || "").toLowerCase();
    row.answers = row.answers || {};
    row.materials = row.materials || {};

    const urls = urlsFromText(text);
    if (urls.length) {
      row.materials.source = "product_link";
      row.materials.productUrl = urls[urls.length - 1];
    } else if (
      /(?:send|paste|provide|share)(?:\s+me)?(?:\s+a)?\s+(?:retailer\s+|product\s+)?link/.test(lower) ||
      /(?:i(?:'|’)ll|i will)\s+send.*link/.test(lower)
    ) {
      row.materials.source = "product_link";
    } else if (
      /(?:i already have|i have already got|already bought|already purchased|have the new)/.test(lower)
    ) {
      row.materials.source = "owned";
    }

    if ((job.questions || []).includes("quantity") && row.answers.quantity === undefined) {
      if (/\b(?:a|an|one|1)\b/.test(lower)) {
        row.answers.quantity = "1";
        row.qty = 1;
      }
    }

    if ((job.questions || []).includes("disposal") && row.answers.disposal === undefined) {
      if (/\b(?:do not|don't|dont|no)\s+(?:remove|dispose|take away)/.test(lower)) {
        row.answers.disposal = "no";
      } else if (
        /\b(?:remove|dispose(?:\s+of)?|take away|clear away)\b/.test(lower) &&
        /\b(?:old|existing|current|toilet|appliance|machine|item)\b/.test(lower)
      ) {
        row.answers.disposal = "yes";
      }
    }

    if ((job.questions || []).includes("applianceAction") && row.answers.applianceAction === undefined) {
      if (/\b(?:replace|replacing|replacement)\b/.test(lower)) {
        row.answers.applianceAction = "replace";
      } else if (/\bdisconnect(?:ion)?(?:\s+only)?\b/.test(lower)) {
        row.answers.applianceAction = "disconnect";
      } else if (/\b(?:install|fit|connect)\b/.test(lower)) {
        row.answers.applianceAction = "install";
      }
    }
  }

  function applyProductToRow(row, product, fallbackUrl) {
    row.materials = row.materials || {};
    Object.assign(row.materials, {
      source: "product_link",
      productUrl: product.url || fallbackUrl,
      productName: product.name,
      retailer: product.retailer || new URL(fallbackUrl).hostname.replace(/^www\./, ""),
      unitPrice: Number(product.price),
      currency: product.currency || "GBP",
      delivery: Number(product.delivery || 0),
      sku: product.sku || "",
      model: product.model || "",
      image: product.image || "",
      availability: product.availability || "",
      productCheckedAt: product.checkedAt || new Date().toISOString()
    });
    delete row.materials.productConfirmed;
    delete row.materials.productConfirmedLabel;
  }

  async function fetchProduct(url) {
    const product = await api({
      action: "product",
      url,
      session: state.session
    });

    if (!product?.ok || !product.name || !Number(product.price)) {
      throw new Error("Product details could not be read");
    }

    return product;
  }

  async function hydrateCapturedProductLinks() {
    for (const row of state.jobs) {
      const material = row.materials || (row.materials = {});
      if (
        material.source !== "product_link" ||
        !material.productUrl ||
        (material.productName && Number(material.unitPrice))
      ) {
        continue;
      }

      try {
        const product = await fetchProduct(material.productUrl);
        applyProductToRow(row, product, material.productUrl);
      } catch (error) {
        console.error(error);
        delete material.productUrl;
        delete material.productName;
        delete material.unitPrice;
        assistant(
          "I could not reliably read that retailer page. Please paste another link for the same item when asked."
        );
      }
    }
  }

  function restoreCurrentPrompt(interrupt) {
    if (interrupt && state.current) {
      setQuestionInput(state.current);
      return;
    }

    if (state.stage === "clarify-primary") {
      setPrompt(
        state.pendingQuestion || "Could you tell me more about the job?",
        "Type your answer"
      );
      renderTextOptions(state.pendingOptions);
      return;
    }

    if (state.stage === "addJob") {
      setPrompt("What else needs doing?", "Describe the additional work");
      return;
    }

    setPrompt(
      "What needs doing?",
      "Describe the repair, fitting or assembly job"
    );
  }

  function clearPending() {
    state.pendingDescription = "";
    state.pendingAppend = false;
    state.pendingClarifications = [];
    state.pendingQuestion = "";
    state.pendingOptions = [];
  }

  function mergeJobs(rows) {
    for (const row of rows) {
      const existing = state.jobs.find((job) => job.id === row.id);
      if (existing) {
        existing.qty += row.qty;
        existing.answers = Object.assign(existing.answers || {}, row.answers || {});
        existing.materials = Object.assign(
          existing.materials || {},
          row.materials || {}
        );
      } else {
        row.materials = row.materials || {};
        state.jobs.push(row);
      }
    }
  }

  function ruleMatch(text) {
    const lower = text.toLowerCase();
    const scores = [];

    for (const job of Object.values(JOBS)) {
      let score = 0;
      for (const alias of [job.name, ...(job.aliases || [])]) {
        if (lower.includes(alias.toLowerCase())) {
          score += alias.length + 8;
        }
      }
      if (score) scores.push([score, job.id]);
    }

    scores.sort((a, b) => b[0] - a[0]);
    return [...new Set(scores.slice(0, 10).map((item) => item[1]))];
  }

  function fallbackClarification(text) {
    const lower = String(text || "").toLowerCase();

    if (lower.includes("tap")) {
      return "Is the tap dripping from the spout, leaking around the base or underneath, stiff to operate, damaged, or being replaced?";
    }

    if (lower.includes("tv")) {
      return "Are you looking to buy a TV, have a TV mounted on the wall, or deal with a TV fault?";
    }

    if (lower.includes("light")) {
      return "Is there a fault with the light, or would you like an existing light fitting replaced?";
    }

    if (lower.includes("door")) {
      return "Is the door sticking, not closing, or is the problem with the handle, hinges or lock?";
    }

    if (lower.includes("wardrobe") || lower.includes("furniture")) {
      return "Does it need assembling, dismantling, securing, adjusting or repairing?";
    }

    return "What is happening, or what would you like repaired, fitted, assembled or replaced?";
  }

  function prepareQueue() {
    const queue = [];

    for (const row of state.jobs) {
      const job = JOBS[row.id];
      if (!job) continue;
      row.answers = row.answers || {};
      row.materials = row.materials || {};

      const addJobQuestion = (key) => {
        if (skipPerJob.has(key)) return;
        if (row.answers[key] !== undefined) return;
        const definition = QUESTIONS[key];
        if (!definition) return;
        queue.push({
          id: key,
          scope: "job",
          jobId: row.id,
          label: personalise(definition.label, job.name, key),
          type: definition.type || "choice",
          options: definition.options || null,
          min: definition.min,
          max: definition.max,
          placeholder: key === "quantity" ? "Enter a number" : ""
        });
      };

      const keys = job.questions || [];
      const applianceFlow = keys.includes("applianceAction");

      if (applianceFlow && row.answers.applianceAction === undefined) {
        addJobQuestion("applianceAction");
        continue;
      }

      if (keys.includes("quantity") && row.answers.quantity === undefined) {
        addJobQuestion("quantity");
        continue;
      }

      const materialQuestions = buildMaterialQuestions(row, job);
      if (materialQuestions.length) {
        queue.push(...materialQuestions);
        continue;
      }

      for (const key of keys) {
        if (key === "applianceAction" || key === "quantity") continue;
        addJobQuestion(key);
      }
    }

    for (const commonQuestion of commonQuestions) {
      if (commonQuestion.id === "postcode" && state.common.postcode) continue;
      if (state.common[commonQuestion.id] !== undefined) continue;
      queue.push({ ...commonQuestion });
    }

    state.queue = queue;
    state.questionIndex = 0;
    state.current = queue[0] || null;
  }

  function needsMainItem(job, row = null) {
    if (job.requiresProduct && row?.answers?.applianceAction === "disconnect") return false;
    return Boolean(
      job.requiresProduct ||
      (job.questions || []).includes("supply") ||
      Number(job.suppliedItemHigh || 0) > 0
    );
  }

  function buildMaterialQuestions(row, job) {
    if (!needsMainItem(job, row)) return [];

    const material = row.materials || (row.materials = {});
    const questions = [];
    const add = (id, label, type = "text", options = null, placeholder = "") => {
      if (material[id] !== undefined) return;
      questions.push({
        id,
        scope: "material",
        jobId: row.id,
        label: `${label} — ${job.name}`,
        type,
        options,
        placeholder
      });
    };

    add(
      "source",
      "Do you already have the item, or would you like to send a link to the item you want?",
      "choice",
      [
        ["owned", "I already have the item"],
        ["product_link", "I’ll send a product link"]
      ]
    );

    if (!material.source) return questions;

    if (material.source === "owned") {
      add(
        "productName",
        "What is the product name, model or product code?",
        "text",
        null,
        "For example: Bosch WAN28258GB or Grohe Start Edge"
      );
      if (!material.productName) return questions;
    }

    if (material.source === "product_link") {
      add(
        "productUrl",
        "Paste the retailer link to the exact item you want",
        "url",
        null,
        "https://..."
      );
      if (!material.productUrl || !material.productName || !Number(material.unitPrice)) {
        return questions;
      }

      add(
        "productConfirmed",
        `I found “${material.productName}”${material.retailer ? ` from ${material.retailer}` : ""} at £${formatMoney(material.unitPrice)}. Is this the correct item and displayed price?`,
        "choice",
        [
          ["yes", "Yes, that is correct"],
          ["no", "No, I’ll send another link"]
        ]
      );
      if (material.productConfirmed !== "yes") return questions;
    }

    add(
      "compatibility",
      "Are you confident this exact item is suitable for the existing fitting, measurements and location?",
      "choice",
      [
        ["confirmed", "Yes, I have checked"],
        ["review", "I am not completely certain"]
      ]
    );

    return questions;
  }

  async function readProductLink(raw, question) {
    let parsedUrl;
    try {
      parsedUrl = new URL(String(raw).trim());
      if (!/^https?:$/.test(parsedUrl.protocol)) throw new Error("Invalid protocol");
    } catch {
      assistant("Please paste the full retailer link, starting with https://");
      setQuestionInput(question);
      return;
    }

    setStatus("Reading the product page…");
    const row = state.jobs.find((job) => job.id === question.jobId);
    if (!row) return;
    row.materials = row.materials || {};

    try {
      const product = await fetchProduct(parsedUrl.href);
      applyProductToRow(row, product, parsedUrl.href);

      prepareQueue();
      state.stage = "questions";
      askCurrent();
      updateSummary();
      setMode("Live product page checked");
    } catch (error) {
      console.error(error);
      assistant(
        "I could not reliably read the product name and current price from that page. Please send another retailer link for the same item."
      );
      setQuestionInput(question);
    }
  }

  function clearLinkedProduct(material) {
    [
      "productUrl",
      "productName",
      "retailer",
      "unitPrice",
      "currency",
      "delivery",
      "sku",
      "model",
      "image",
      "availability",
      "productCheckedAt",
      "productConfirmed",
      "productConfirmedLabel",
      "compatibility",
      "compatibilityLabel"
    ].forEach((key) => delete material[key]);
  }

  function personalise(label, jobName, key) {
    if (key === "quantity") {
      return `How many are needed for “${jobName}”?`;
    }
    return `${label} — ${jobName}`;
  }

  function storeAnswer(question, value, label) {
    if (question.scope === "job") {
      const row = state.jobs.find((job) => job.id === question.jobId);
      if (row) {
        row.answers[question.id] = value;
        if (question.id === "quantity") row.qty = clampQty(value);
      }
      return;
    }

    if (question.scope === "material") {
      const row = state.jobs.find((job) => job.id === question.jobId);
      if (!row) return;
      row.materials = row.materials || {};

      if (question.id === "source" && row.materials.source !== value) {
        clearLinkedProduct(row.materials);
        delete row.materials.productName;
        delete row.materials.productNameLabel;
      }

      if (question.id === "productConfirmed" && value === "no") {
        clearLinkedProduct(row.materials);
        row.materials.source = "product_link";
        row.materials.sourceLabel = "I’ll send a product link";
        return;
      }

      row.materials[question.id] = value;
      row.materials[`${question.id}Label`] = label;
      return;
    }

    state.common[question.id] = value;
    state.common[`${question.id}Label`] = label;
  }

  function askCurrent() {
    if (!state.current) {
      finishSurvey();
      return;
    }

    assistant(state.current.label);
    setQuestionInput(state.current);
  }

  function setQuestionInput(question) {
    const isNumber = question.type === "number";
    const isCurrency = question.type === "currency";
    const isText = question.type === "text" || question.type === "url";

    $("#survey-input").type = "text";
    $("#survey-input").inputMode = isNumber ? "numeric" : isCurrency ? "decimal" : "text";
    $("#survey-input").placeholder =
      question.placeholder ||
      (isText ? "Type your answer" : "Type an answer or choose below");
    $("#survey-label").textContent = question.label;
    renderOptions(question.options || []);
    $("#survey-input").focus();
  }

  function renderOptions(options) {
    const wrap = $("#survey-options");
    wrap.innerHTML = "";

    for (const [value, label] of options) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "survey-option";
      button.textContent = label;
      button.onclick = () => {
        $("#survey-input").value = value;
        $("#survey-form").requestSubmit();
      };
      wrap.appendChild(button);
    }
  }

  function renderTextOptions(options) {
    renderOptions((options || []).map((option) => [option, option]));
  }

  function setPrompt(label, placeholder) {
    $("#survey-label").textContent = label;
    $("#survey-input").placeholder = placeholder;
    renderOptions([]);
    $("#survey-input").focus();
  }

  function finishSurvey(message) {
    state.stage = "complete";
    state.current = null;
    state.estimate = calculateEstimate();

    const completionMessage = state.estimate.fixedReady
      ? "That gives me enough information to build a fixed itemised quote. Review the selected product and total on the right."
      : state.estimate.review
      ? "I have built the itemised estimate, but one or more details need checking before the price can be fixed."
      : "That gives me enough information to build the guide estimate. Review the itemised price range on the right.";

    assistant(message || completionMessage);

    setPrompt(
      "Add a note or use the buttons beside your estimate",
      "The estimate is ready"
    );
    $("#survey-input").disabled = true;
    $("#survey-send").disabled = true;
    $("#survey-final-actions").classList.remove("hidden");
    $("#survey-quote")?.classList.remove("hidden");
    updateSummary();

    document
      .querySelector(".live-quote-card")
      .scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startAddJob() {
    state.stage = "addJob";
    state.estimate = null;
    clearPending();
    $("#survey-input").disabled = false;
    $("#survey-send").disabled = false;
    $("#survey-final-actions").classList.add("hidden");
    assistant("What else would you like added to the same visit?");
    setPrompt(
      "Describe the additional job",
      "For example: also hang a mirror in the hallway"
    );
  }

  function calculateEstimate() {
    let minutes = 0;
    let consumablesLow = 0;
    let consumablesHigh = 0;
    let suppliedItemsLow = 0;
    let suppliedItemsHigh = 0;
    let deliveryLow = 0;
    let deliveryHigh = 0;
    let handlingLow = 0;
    let handlingHigh = 0;
    let review = false;
    let unsafe = false;
    let fixedReady = true;
    const notes = [];
    const materialLines = [];

    for (const row of state.jobs) {
      const job = JOBS[row.id];
      if (!job) continue;

      let jobMinutes =
        job.baseMinutes +
        (Math.max(1, row.qty) - 1) *
          Math.max(20, Math.round(job.baseMinutes * 0.65));
      let jobConsumablesLow = Number(job.materialLow || 0) * row.qty;
      let jobConsumablesHigh = Number(job.materialHigh || 0) * row.qty;
      const answers = row.answers || {};
      const material = row.materials || {};

      if (answers.access === "restricted") jobMinutes *= 1.25;
      if (answers.access === "unknown") jobMinutes *= 1.08;
      if (answers.condition === "average") jobMinutes *= 1.15;
      if (answers.condition === "poor") jobMinutes *= 1.4;
      if (answers.condition === "unknown") jobMinutes *= 1.08;
      if (answers.area === "tiny") jobMinutes *= 0.8;
      if (answers.area === "medium") jobMinutes *= 1.55;
      if (answers.area === "large") jobMinutes *= 2.35;
      if (answers.pattern === "brick") jobMinutes *= 1.15;
      if (answers.pattern === "complex") jobMinutes *= 1.45;
      if (answers.wall === "masonry" || answers.wall === "stud") jobMinutes += 10 * row.qty;
      if (answers.wall === "tile") jobMinutes += 25 * row.qty;
      if (answers.weight === "medium") jobMinutes *= 1.12;
      if (answers.weight === "heavy") jobMinutes *= 1.35;
      if (answers.ceiling === "high") jobMinutes *= 1.35;
      if (answers.ceiling === "fragile") jobMinutes *= 1.25;
      if (answers.wallFix === "yes") jobMinutes += 20 * row.qty;
      if (answers.applianceType === "integrated") jobMinutes += 70 * row.qty;
      if (answers.applianceAction === "replace") jobMinutes += 20 * row.qty;
      if (answers.applianceAction === "install") jobMinutes += 15 * row.qty;
      if (answers.deliveryPosition === "inside") jobMinutes += 20 * row.qty;
      if (["not_delivered", "unknown"].includes(answers.deliveryPosition)) fixedReady = false;

      if (answers.disposal === "yes") {
        jobMinutes += 20;
        jobConsumablesLow += 10;
        jobConsumablesHigh += 40;
      }

      if (answers.isolation === "no") {
        jobMinutes += 35;
        review = true;
        fixedReady = false;
        notes.push("Water isolation needs review");
      }
      if (answers.connections === "partial") {
        jobMinutes += 45;
        review = true;
        fixedReady = false;
      }
      if (answers.connections === "no") {
        review = true;
        fixedReady = false;
        notes.push("New connections are outside a simple installation quote");
      }

      if (job.electrical) {
        if (["intermittent", "fault"].includes(answers.electricalCondition)) {
          review = true;
          fixedReady = false;
        }
        if (["bathroom", "outside"].includes(answers.location)) {
          review = true;
          fixedReady = false;
        }
        if (["tripping", "burning"].includes(answers.symptoms)) {
          unsafe = true;
          review = true;
          fixedReady = false;
        }
      }

      if (Object.values(answers).includes("unknown")) fixedReady = false;
      if (job.specialistReview) {
        review = true;
        fixedReady = false;
      }

      if (needsMainItem(job, row)) {
        const source = material.source;
        if (!source) fixedReady = false;

        if (source === "owned") {
          if (!material.productName || material.compatibility !== "confirmed") {
            fixedReady = false;
          }
          materialLines.push({
            jobId: row.id,
            source,
            name: material.productName || "Customer-supplied item",
            url: "",
            low: 0,
            high: 0,
            note: "Already owned by customer"
          });
        } else if (source === "product_link") {
          const itemPrice = Number(material.unitPrice || 0) * row.qty;
          const delivery = Number(material.delivery || 0);
          const handling = roundMoney(
            (itemPrice + delivery) * Number(CONFIG.materialHandlingPercent || 0) / 100
          );

          if (
            !material.productName ||
            itemPrice <= 0 ||
            material.productConfirmed !== "yes" ||
            material.compatibility !== "confirmed"
          ) {
            fixedReady = false;
          }

          suppliedItemsLow += itemPrice;
          suppliedItemsHigh += itemPrice;
          deliveryLow += delivery;
          deliveryHigh += delivery;
          handlingLow += handling;
          handlingHigh += handling;
          materialLines.push({
            jobId: row.id,
            source,
            name: material.productName || "Selected item",
            url: material.productUrl || "",
            low: itemPrice,
            high: itemPrice,
            delivery,
            handling,
            note: `Selected by customer from ${material.retailer || "retailer link"}`
          });
        } else {
          fixedReady = false;
        }

        if (material.compatibility === "review") {
          review = true;
          fixedReady = false;
        }
      }

      minutes += jobMinutes;
      consumablesLow += jobConsumablesLow;
      consumablesHigh += jobConsumablesHigh;
    }

    const access = state.common.access;
    if (access === "tenant" || access === "concierge") minutes += 15;
    if (access === "unknown") {
      minutes += 10;
      fixedReady = false;
    }
    if (!state.common.postcode || !/^(SW\d{1,2}|NW\d{1,2}|W\d{1,2})/i.test(state.common.postcode.trim())) fixedReady = false;
    if (!state.common.parking || state.common.parking === "unknown") fixedReady = false;

    minutes = Math.max(45, Math.round((minutes * 0.9) / 5) * 5);
    const labour = labourCost(minutes);
    const travel = travelCost(state.common.postcode);
    const parking = parkingCost(state.common.parking, minutes);
    const low = roundMoney(
      labour + consumablesLow + suppliedItemsLow + deliveryLow + handlingLow + travel + parking.low
    );
    const high = roundMoney(
      labour + consumablesHigh + suppliedItemsHigh + deliveryHigh + handlingHigh + travel + parking.high
    );

    if (unsafe || review) fixedReady = false;

    return {
      reference: state.quoteReference,
      minutes,
      labour,
      consumablesLow: roundMoney(consumablesLow),
      consumablesHigh: roundMoney(consumablesHigh),
      suppliedItemsLow: roundMoney(suppliedItemsLow),
      suppliedItemsHigh: roundMoney(suppliedItemsHigh),
      deliveryLow: roundMoney(deliveryLow),
      deliveryHigh: roundMoney(deliveryHigh),
      handlingLow: roundMoney(handlingLow),
      handlingHigh: roundMoney(handlingHigh),
      materialsLow: roundMoney(consumablesLow + suppliedItemsLow + deliveryLow + handlingLow),
      materialsHigh: roundMoney(consumablesHigh + suppliedItemsHigh + deliveryHigh + handlingHigh),
      travel,
      parkingLow: parking.low,
      parkingHigh: parking.high,
      low,
      high,
      fixedTotal: fixedReady ? high : null,
      fixedReady,
      status: unsafe ? "unsafe" : review ? "review" : fixedReady ? "fixed" : "guide",
      review,
      unsafe,
      notes,
      materialLines
    };
  }

  function labourCost(minutes) {
    if (minutes <= 60) return CONFIG.firstHour;
    if (minutes <= 240) {
      return Math.max(
        CONFIG.firstHour,
        CONFIG.firstHour +
          Math.ceil((minutes - 60) / 30) * CONFIG.additionalHalfHour
      );
    }
    if (minutes <= 300) return CONFIG.halfDay;
    return Math.ceil(minutes / 480) * CONFIG.fullDay;
  }

  function travelCost(rawPostcode) {
    const match = String(rawPostcode || "")
      .trim()
      .toUpperCase()
      .match(/^(SW\d{1,2}|NW\d{1,2}|W\d{1,2})(?=\s|[A-Z]|$)/);

    if (!match) return 25;

    const band = CONFIG.bands?.[match[1]];
    return band === "core" ? 0 : band === "near" ? 15 : 30;
  }

  function parkingCost(value, minutes) {
    const hours = Math.max(1, Math.ceil(minutes / 60));

    if (value === "private" || value === "permit") {
      return { low: 0, high: 0 };
    }
    if (value === "paid") {
      return { low: hours * 4, high: hours * 9 };
    }
    if (value === "loading") {
      return { low: 0, high: hours * 4 };
    }
    return { low: 0, high: hours * 7 };
  }

  function updateSummary() {
    const list = $("#live-job-list");

    if (!state.jobs.length) {
      list.innerHTML = '<p class="muted">Your jobs will appear here as they are identified.</p>';
    } else {
      list.innerHTML = state.jobs.map((row) => {
        const job = JOBS[row.id];
        const material = row.materials || {};
        const materialText = materialSummary(material);
        return `
          <div class="live-job">
            <span>${row.qty} ×</span>
            <strong>${escapeHtml(job?.name || row.id)}</strong>
            ${job?.specialistReview ? "<small>Review may be required</small>" : ""}
            ${materialText ? `<small class="material-note">${escapeHtml(materialText)}</small>` : ""}
          </div>`;
      }).join("");
    }

    const materialWrap = $("#live-material-list");
    if (materialWrap) {
      const rows = state.jobs
        .filter((row) => Object.keys(row.materials || {}).length)
        .map((row) => {
          const material = row.materials || {};
          const name = material.productName || material.preference || "Material details being collected";
          const link = material.productUrl
            ? `<a href="${escapeAttribute(material.productUrl)}" target="_blank" rel="noopener">View item</a>`
            : "";
          return `<div class="material-summary-row"><strong>${escapeHtml(JOBS[row.id]?.name || row.id)}</strong><span>${escapeHtml(name)}</span>${link}</div>`;
        });
      materialWrap.innerHTML = rows.length
        ? `<h3>Items and materials</h3>${rows.join("")}`
        : "";
    }

    const details = [];
    if (state.common.postcode) details.push(["Postcode", state.common.postcode]);
    if (state.common.accessLabel) details.push(["Access", state.common.accessLabel]);
    if (state.common.parkingLabel) details.push(["Parking", state.common.parkingLabel]);
    if (state.common.urgencyLabel) details.push(["Timing", state.common.urgencyLabel]);

    $("#live-details").innerHTML = details.map(([name, value]) => `
      <div class="summary-line"><span>${escapeHtml(name)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");

    const estimate = state.estimate;
    const box = $("#live-estimate");
    const quoteButton = $("#survey-book");

    if (!estimate) {
      box.className = "live-estimate";
      box.innerHTML = "<small>Guide estimate</small><strong>Not calculated yet</strong><span>Complete the questions to build the estimate.</span>";
      if (quoteButton) quoteButton.textContent = "Review price and choose booking type";
      return;
    }

    if (estimate.unsafe) {
      box.className = "live-estimate warning";
      box.innerHTML = `<small>Safety review</small><strong>Specialist assessment required</strong><span>${formatTime(estimate.minutes)} allowed for assessment. Online payment is not available for unsafe symptoms.</span>`;
      if (quoteButton) quoteButton.textContent = "Review safety notes";
      return;
    }

    const statusLabel = estimate.fixedReady
      ? "Fixed quote ready"
      : estimate.review
      ? "Review required"
      : "Guide estimate";
    const totalText = estimate.fixedReady
      ? `£${formatMoney(estimate.fixedTotal)}`
      : `£${formatMoney(estimate.low)}–£${formatMoney(estimate.high)}`;

    box.className = "live-estimate" + (estimate.review ? " warning" : estimate.fixedReady ? " fixed" : "");
    box.innerHTML = `
      <small>${statusLabel} · ${escapeHtml(estimate.reference)}</small>
      <strong>${totalText}</strong>
      <span>${formatTime(estimate.minutes)} expected visit time${estimate.review ? " · checked before confirmation" : ""}</span>
      <div class="estimate-breakdown">
        <span>Labour <b>£${formatMoney(estimate.labour)}</b></span>
        <span>Consumables <b>£${formatMoney(estimate.consumablesLow)}–£${formatMoney(estimate.consumablesHigh)}</b></span>
        <span>Supplied items <b>£${formatMoney(estimate.suppliedItemsLow)}–£${formatMoney(estimate.suppliedItemsHigh)}</b></span>
        <span>Delivery and handling <b>£${formatMoney(estimate.deliveryLow + estimate.handlingLow)}–£${formatMoney(estimate.deliveryHigh + estimate.handlingHigh)}</b></span>
        <span>Travel and parking <b>£${formatMoney(estimate.travel + estimate.parkingLow)}–£${formatMoney(estimate.travel + estimate.parkingHigh)}</b></span>
      </div>`;

    if (quoteButton) {
      quoteButton.textContent = estimate.fixedReady ? "Choose fixed or estimated price" : "Review estimate and book assessment";
    }
  }

  function materialSummary(material) {
    const labels = {
      owned: "Customer already has the item",
      product_link: "Selected from customer product link"
    };
    const base = labels[material.source] || "";
    return [base, material.productName || material.preference || ""].filter(Boolean).join(" · ");
  }

  function saveForBooking() {
    if (!state.estimate) return;

    localStorage.setItem(
      "hmlBookingDraft",
      JSON.stringify({
        description: buildDescription(),
        jobs: state.jobs,
        postcode: state.common.postcode || "",
        parking: state.common.parking || "unknown",
        access: state.common.access || "",
        estimate: state.estimate,
        quoteReference: state.quoteReference,
        materials: state.jobs.map((job) => ({ id: job.id, materials: job.materials || {} })),
        answers: {
          common: state.common,
          jobs: state.jobs
        },
        createdAt: new Date().toISOString()
      })
    );

    location.href = BASE + "/booking.html";
  }

  function saveForQuote() {
    if (!state.estimate) return;
    const draft = {
      reference: state.quoteReference,
      description: buildDescription(),
      jobs: state.jobs,
      common: state.common,
      estimate: state.estimate,
      createdAt: new Date().toISOString()
    };
    localStorage.setItem("hmlQuoteDraft", JSON.stringify(draft));
    location.href = BASE + "/quote.html";
  }

  function buildDescription() {
    return (
      state.jobs
        .map((row) => `${row.qty} × ${JOBS[row.id]?.name || row.id}`)
        .join("; ") +
      (state.description
        ? `. Original description: ${state.description}`
        : "")
    );
  }

  async function api(body) {
    const endpoint = CONFIG.aiApi || "/api/ai-survey";
    const url = /^https?:\/\//i.test(endpoint) ? endpoint : BASE + endpoint;

    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || "AI unavailable");
    }

    return data;
  }

  function assistant(text, type = "") {
    const element = document.createElement("div");
    element.className = "chat-bubble assistant" + (type ? ` ${type}` : "");
    element.innerHTML = `<p>${escapeHtml(text)}</p>`;
    $("#survey-chat").appendChild(element);
    record("Assistant", text);
    scrollChat();
  }

  function user(text) {
    const element = document.createElement("div");
    element.className = "chat-bubble user";
    element.innerHTML = `<p>${escapeHtml(displayValue(text))}</p>`;
    $("#survey-chat").appendChild(element);
    record("Customer", displayValue(text));
    scrollChat();
  }

  function displayValue(value) {
    if (state.current?.options) {
      const option = state.current.options.find((item) => item[0] === value);
      if (option) return option[1];
    }
    return value;
  }

  function scrollChat() {
    const chat = $("#survey-chat");
    chat.scrollTop = chat.scrollHeight;
  }

  function disable(disabled) {
    const complete = state.stage === "complete";
    $("#survey-send").disabled = disabled || complete;
    $("#survey-input").disabled = disabled || complete;
    setStatus(
      disabled
        ? "Working…"
        : complete
        ? "Estimate complete"
        : "Answer in your own words or choose an option."
    );
  }

  function setStatus(text) {
    $("#survey-status").textContent = text;
  }

  function setMode(text) {
    $("#ai-mode").textContent = text;
  }

  function clampQty(value) {
    const number = parseInt(value, 10);
    return Number.isFinite(number)
      ? Math.max(1, Math.min(30, number))
      : 1;
  }

  function formatTime(minutes) {
    if (minutes < 60) return `${minutes} minutes`;
    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;
    return `${hours} hr${hours === 1 ? "" : "s"}${
      remaining ? ` ${remaining} min` : ""
    }`;
  }

  function parseMoney(value) {
    const number = Number(String(value ?? "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(number) ? Math.max(0, roundMoney(number)) : 0;
  }

  function roundMoney(value) {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  }

  function formatMoney(value) {
    const number = Number(value || 0);
    return Number.isInteger(number) ? String(number) : number.toFixed(2);
  }

  function makeQuoteReference() {
    const date = new Date();
    const part = `${String(date.getFullYear()).slice(-2)}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
    const random = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `HML-${part}-${random}`;
  }

  function escapeAttribute(value) {
    const raw = String(value || "").trim();
    if (!/^https?:\/\//i.test(raw)) return "#";
    return escapeHtml(raw);
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      }[character])
    );
  }
})();

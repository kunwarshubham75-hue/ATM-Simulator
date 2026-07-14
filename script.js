(function(){
  // ---------- In-memory account state ----------
  let account = {
    pin: "1234",
    balance: 128000.00,
    transactions: [
      { desc: "Opening balance", type: "credit", amount: 128000.00, date: "Jul 01" }
    ]
  };

  let pinBuffer = "";
  let attemptsLeft = 3;
  let withdrawAmount = null;
  let customDigits = "";
  let depositDigits = "";
  let newPinBuffer = "";
  let confirmPinBuffer = "";

  const $ = (id) => document.getElementById(id);
  const views = {};
  document.querySelectorAll(".view").forEach(v => views[v.id] = v);

  function show(viewId){
    Object.values(views).forEach(v => v.classList.add("hidden"));
    views["view-" + viewId].classList.remove("hidden");
  }

  function fmt(n){
    return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // ---------- Keypad builder ----------
  function buildKeypad(container, onDigit, onClear, onEnter){
    container.innerHTML = "";
    const layout = ["1","2","3","4","5","6","7","8","9","clear","0","enter"];
    layout.forEach(k => {
      const b = document.createElement("button");
      b.className = "key";
      if (k === "clear"){ b.classList.add("wide","clear"); b.textContent = "Clear"; b.onclick = onClear; }
      else if (k === "enter"){ b.classList.add("wide","enter"); b.textContent = "Enter"; b.onclick = onEnter; }
      else { b.textContent = k; b.onclick = () => onDigit(k); }
      container.appendChild(b);
    });
  }

  // ---------- Card insert ----------
  $("btnInsertCard").addEventListener("click", () => {
    const slot = $("cardSlot");
    slot.classList.add("animating");
    setTimeout(() => {
      slot.classList.remove("animating");
      pinBuffer = "";
      attemptsLeft = 3;
      $("pinErr").textContent = "";
      updateDots("pinDots", 0);
      show("pin");
    }, 900);
  });

  // ---------- PIN entry ----------
  function updateDots(containerId, count, errState){
    const dots = $(containerId).querySelectorAll(".pin-dot");
    dots.forEach((d, i) => {
      d.classList.toggle("filled", i < count);
      d.classList.toggle("err", !!errState);
    });
  }

  buildKeypad($("pinKeypad"),
    (d) => {
      if (pinBuffer.length >= 4) return;
      pinBuffer += d;
      updateDots("pinDots", pinBuffer.length);
      if (pinBuffer.length === 4) setTimeout(checkPin, 250);
    },
    () => { pinBuffer = ""; $("pinErr").textContent = ""; updateDots("pinDots", 0); },
    () => { if (pinBuffer.length === 4) checkPin(); }
  );

  function checkPin(){
    if (pinBuffer === account.pin){
      $("pinErr").textContent = "";
      renderMenu();
      show("menu");
    } else {
      attemptsLeft--;
      updateDots("pinDots", 4, true);
      if (attemptsLeft <= 0){
        $("pinErr").textContent = "Too many attempts. Card ejected.";
        setTimeout(() => { pinBuffer = ""; show("welcome"); }, 1600);
      } else {
        $("pinErr").textContent = `Incorrect PIN. ${attemptsLeft} attempt(s) left.`;
        setTimeout(() => { pinBuffer = ""; updateDots("pinDots", 0); }, 900);
      }
    }
  }

  // ---------- Menu navigation ----------
  document.querySelectorAll(".menu-item").forEach(item => {
    item.addEventListener("click", () => {
      const nav = item.dataset.nav;
      if (nav === "balance") renderBalance();
      if (nav === "withdraw") renderWithdraw();
      if (nav === "deposit") renderDeposit();
      if (nav === "statement") renderStatement();
      if (nav === "changepin") renderChangePinStart();
      show(nav === "changepin" ? "changepin-current" : nav);
    });
  });

  document.querySelectorAll("[data-back]").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.back;
      if (target === "menu") renderMenu();
      show(target);
    });
  });

  $("btnExitSession").addEventListener("click", () => {
    show("exit");
    setTimeout(() => show("welcome"), 2200);
  });

  function renderMenu(){ /* nothing dynamic yet, placeholder for future personalization */ }

  // ---------- Balance ----------
  function renderBalance(){
    $("balAmount").textContent = fmt(account.balance);
  }

  // ---------- Withdraw ----------
  function renderWithdraw(){
    withdrawAmount = null;
    $("withdrawErr").textContent = "";
    $("withdrawField").textContent = "Select an amount";
    $("withdrawField").classList.add("placeholder");
    $("btnConfirmWithdraw").disabled = true;
    document.querySelectorAll("#quickAmounts .amount-btn").forEach(b => b.classList.remove("active"));
  }

  document.querySelectorAll("#quickAmounts .amount-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (btn.dataset.amt === "custom"){
        customDigits = "";
        $("customAmountField").textContent = "₹0";
        $("customAmountErr").textContent = "";
        show("withdraw-custom");
        return;
      }
      document.querySelectorAll("#quickAmounts .amount-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      withdrawAmount = parseInt(btn.dataset.amt, 10);
      $("withdrawField").classList.remove("placeholder");
      $("withdrawField").textContent = fmt(withdrawAmount);
      $("withdrawErr").textContent = "";
      $("btnConfirmWithdraw").disabled = false;
    });
  });

  buildKeypad($("customKeypad"),
    (d) => {
      if (customDigits.length >= 6) return;
      customDigits += d;
      $("customAmountField").textContent = "₹" + (parseInt(customDigits || "0", 10)).toLocaleString("en-IN");
    },
    () => { customDigits = ""; $("customAmountField").textContent = "₹0"; $("customAmountErr").textContent = ""; },
    () => {
      const val = parseInt(customDigits || "0", 10);
      if (val <= 0){ $("customAmountErr").textContent = "Enter an amount greater than ₹0."; return; }
      if (val % 100 !== 0){ $("customAmountErr").textContent = "Amount must be a multiple of ₹100."; return; }
      withdrawAmount = val;
      show("withdraw");
      $("withdrawField").classList.remove("placeholder");
      $("withdrawField").textContent = fmt(withdrawAmount);
      $("btnConfirmWithdraw").disabled = false;
      document.querySelectorAll("#quickAmounts .amount-btn").forEach(b => b.classList.remove("active"));
    }
  );

  $("btnConfirmWithdraw").addEventListener("click", () => {
    if (!withdrawAmount) return;
    if (withdrawAmount > account.balance){
      $("withdrawErr").textContent = "Insufficient funds for this withdrawal.";
      return;
    }
    account.balance -= withdrawAmount;
    account.transactions.unshift({
      desc: "Cash withdrawal", type: "debit", amount: withdrawAmount, date: today()
    });
    $("noteBreakdown").innerHTML = breakdownNotes(withdrawAmount);
    $("withdrawDoneMsg").textContent = `${fmt(withdrawAmount)} dispensed. New balance: ${fmt(account.balance)}.`;
    show("withdraw-done");
    const disp = $("dispenser");
    disp.classList.add("animating");
    setTimeout(() => disp.classList.remove("animating"), 2000);
  });

  function breakdownNotes(amount){
    const denoms = [2000, 500, 200, 100];
    let remaining = amount;
    let lines = [];
    denoms.forEach(d => {
      const count = Math.floor(remaining / d);
      if (count > 0){
        lines.push(`₹${d} x ${count}`);
        remaining -= count * d;
      }
    });
    return lines.join("<br>") || "—";
  }

  function today(){
    const d = new Date();
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  // ---------- Deposit ----------
  function renderDeposit(){
    depositDigits = "";
    $("depositField").textContent = "₹0";
    $("depositErr").textContent = "";
  }

  buildKeypad($("depositKeypad"),
    (d) => {
      if (depositDigits.length >= 6) return;
      depositDigits += d;
      $("depositField").textContent = "₹" + (parseInt(depositDigits || "0", 10)).toLocaleString("en-IN");
    },
    () => { depositDigits = ""; $("depositField").textContent = "₹0"; $("depositErr").textContent = ""; },
    () => {
      const val = parseInt(depositDigits || "0", 10);
      if (val <= 0){ $("depositErr").textContent = "Enter an amount greater than ₹0."; return; }
      account.balance += val;
      account.transactions.unshift({
        desc: "Cash deposit", type: "credit", amount: val, date: today()
      });
      $("depositDoneMsg").textContent = `${fmt(val)} credited. New balance: ${fmt(account.balance)}.`;
      show("deposit-done");
    }
  );

  // ---------- Statement ----------
  function renderStatement(){
    const list = $("stmtList");
    list.innerHTML = "";
    const recent = account.transactions.slice(0, 5);
    if (recent.length === 0){
      list.innerHTML = '<div class="stmt-empty">No transactions yet.</div>';
      return;
    }
    recent.forEach(t => {
      const row = document.createElement("div");
      row.className = "stmt-row";
      row.innerHTML = `
        <span class="desc">${t.desc}<span class="meta">${t.date}</span></span>
        <span class="amt ${t.type === 'credit' ? 'credit' : 'debit'}">${t.type === 'credit' ? '+' : '-'}${fmt(t.amount)}</span>
      `;
      list.appendChild(row);
    });
  }

  // ---------- Change PIN ----------
  function renderChangePinStart(){
    pinBuffer = "";
    $("cpCurrentErr").textContent = "";
    updateDots("cpCurrentDots", 0);
  }

  buildKeypad($("cpCurrentKeypad"),
    (d) => {
      if (pinBuffer.length >= 4) return;
      pinBuffer += d;
      updateDots("cpCurrentDots", pinBuffer.length);
      if (pinBuffer.length === 4) setTimeout(() => {
        if (pinBuffer === account.pin){
          newPinBuffer = "";
          $("cpNewErr").textContent = "";
          updateDots("cpNewDots", 0);
          show("changepin-new");
        } else {
          $("cpCurrentErr").textContent = "Incorrect current PIN.";
          updateDots("cpCurrentDots", 4, true);
          setTimeout(() => { pinBuffer = ""; updateDots("cpCurrentDots", 0); }, 900);
        }
      }, 200);
    },
    () => { pinBuffer = ""; $("cpCurrentErr").textContent = ""; updateDots("cpCurrentDots", 0); },
    () => {}
  );

  buildKeypad($("cpNewKeypad"),
    (d) => {
      if (newPinBuffer.length >= 4) return;
      newPinBuffer += d;
      updateDots("cpNewDots", newPinBuffer.length);
      if (newPinBuffer.length === 4) setTimeout(() => {
        confirmPinBuffer = "";
        $("cpConfirmErr").textContent = "";
        updateDots("cpConfirmDots", 0);
        show("changepin-confirm");
      }, 200);
    },
    () => { newPinBuffer = ""; $("cpNewErr").textContent = ""; updateDots("cpNewDots", 0); },
    () => {}
  );

  buildKeypad($("cpConfirmKeypad"),
    (d) => {
      if (confirmPinBuffer.length >= 4) return;
      confirmPinBuffer += d;
      updateDots("cpConfirmDots", confirmPinBuffer.length);
      if (confirmPinBuffer.length === 4) setTimeout(() => {
        if (confirmPinBuffer === newPinBuffer){
          account.pin = newPinBuffer;
          show("changepin-done");
        } else {
          $("cpConfirmErr").textContent = "PINs don't match. Try again.";
          updateDots("cpConfirmDots", 4, true);
          setTimeout(() => {
            confirmPinBuffer = "";
            updateDots("cpConfirmDots", 0);
          }, 900);
        }
      }, 200);
    },
    () => { confirmPinBuffer = ""; $("cpConfirmErr").textContent = ""; updateDots("cpConfirmDots", 0); },
    () => {}
  );

  // init
  show("welcome");
})();
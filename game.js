class Customer {
    constructor(id, game) {
        this.id = id;
        this.game = game;
        this.entryTime = game.simulationTime;
        this.patience = 60000; // 60s initial patience
        this.startPatience = this.patience;
        this.isBeingServed = false;

        // Items logic
        // Random 1-50 items
        this.items = Math.floor(Math.random() * 50) + 1;

        // Element
        this.element = document.createElement('div');
        this.element.className = 'customer';
        this.element.innerHTML = `
            <div class="customer-body">👤</div>
            <div class="product-badge">${this.items}</div>
            <div class="patience-bar-bg"><div class="patience-bar-fill"></div></div>
            <div class="status-bubble"></div>
        `;

        // Store references
        this.fillBar = this.element.querySelector('.patience-bar-fill');
        this.statusBubble = this.element.querySelector('.status-bubble');
    }

    update(dt) {
        if (this.isBeingServed) return;

        this.patience -= dt;

        // Update Visuals
        const pct = Math.max(0, (this.patience / this.startPatience) * 100);
        this.fillBar.style.width = `${pct}%`;

        // Color
        if (pct > 50) this.fillBar.style.backgroundColor = '#4CAF50';
        else if (pct > 20) this.fillBar.style.backgroundColor = '#ff9800';
        else this.fillBar.style.backgroundColor = '#f44336';

        if (this.patience <= 0) {
            this.game.customerLeavesAngry(this);
        }
    }
}

class Cashier {
    constructor(id, game) {
        this.id = id;
        this.game = game;
        this.queue = [];
        this.state = 'IDLE'; // IDLE, SCANNING, PAYING, REJECTED
        this.currentCustomer = null;
        this.timer = 0;
        this.itemsLeft = 0;

        // Individual Economics
        this.balance = 0; // Running profit/loss for this cashier

        // Create DOM
        this.element = document.createElement('div');
        this.element.className = 'cashier-station';
        this.element.innerHTML = `
            <div class="cashier-desk">
                <div class="cashier-state-lamp"></div>
                <div class="cashier-icon"></div>
            </div>
            <div class="cashier-stats">
                <span class="cashier-balance">$0</span>
            </div>
            <div class="customer-queue"></div>
            <div class="queue-count">0</div>
        `;

        this.queueContainer = this.element.querySelector('.customer-queue');
        this.lamp = this.element.querySelector('.cashier-state-lamp');
        this.countEl = this.element.querySelector('.queue-count');
        this.balanceEl = this.element.querySelector('.cashier-balance');

        // Add to DOM
        document.getElementById('cashier-zone').appendChild(this.element);

        this.updateLamp();
    }

    updateLamp() {
        if (this.state === 'IDLE') this.lamp.style.backgroundColor = '#4CAF50'; // Green
        else if (this.state === 'SCANNING') this.lamp.style.backgroundColor = '#ff9800'; // Orange
        else if (this.state === 'PAYING') this.lamp.style.backgroundColor = '#2196F3'; // Blue
        else if (this.state === 'REJECTED') this.lamp.style.backgroundColor = '#f44336'; // Red
    }

    update(dt) {
        // 1. Economic Drain (Individual Wage)
        // Global wage is paid per cashier instance
        const wageStep = this.game.CASHIER_WAGE_PER_SEC * (dt / 1000);
        this.balance -= wageStep;
        this.game.money -= wageStep; // CRITICAL: Deduct from global wallet

        // Update Balance UI
        this.balanceEl.innerText = `$${Math.floor(this.balance)}`;
        this.balanceEl.style.color = this.balance >= 0 ? '#4CAF50' : '#f44336';

        // 2. Management Overhead: Stricter
        // 8% penalty per cashier beyond 1st
        const overhead = Math.max(0, (this.game.cashiers.length - 1) * 0.08);

        if (this.state === 'IDLE') {
            if (this.queue.length > 0) {
                this.currentCustomer = this.queue.shift();
                this.currentCustomer.isBeingServed = true;

                // Move visually
                this.updateQueueVisuals();

                this.state = 'SCANNING';
                this.itemsLeft = this.currentCustomer.items;
                // Calc time with Overhead
                // Base 500ms + 100ms/item
                this.timer = (500 + (this.itemsLeft * 100)) * (1 + overhead);
                this.updateLamp();
            }
        }
        else if (this.state === 'SCANNING') {
            this.timer -= dt;

            // Visual countdown of items could go here if we want detailed feedback
            if (this.timer <= 0) {
                this.state = 'PAYING';
                this.timer = 2000 * (1 + overhead); // Payment also slowed by admin overhead? Sure.
                this.updateLamp();
            }
        }
        else if (this.state === 'PAYING') {
            this.timer -= dt;
            if (this.timer <= 0) {
                // Payment Failure Chance 5%
                if (Math.random() < 0.05) {
                    this.state = 'REJECTED';
                    this.timer = 3000; // Retry delay
                    this.currentCustomer.statusBubble.innerText = '❌';
                    this.currentCustomer.statusBubble.style.opacity = 1;
                    this.updateLamp();
                } else {
                    // Success
                    // Add Revenue to Cashier Balance
                    this.balance += this.game.REVENUE_PER_CUSTOMER;

                    this.game.completeCustomer(this.currentCustomer);
                    this.currentCustomer = null;
                    this.state = 'IDLE';
                    this.updateLamp();
                    this.updateQueueVisuals();
                }
            }
        }
        else if (this.state === 'REJECTED') {
            this.timer -= dt;
            if (this.timer <= 0) {
                // Retry payment
                this.state = 'PAYING';
                this.timer = 2000;
                this.currentCustomer.statusBubble.style.opacity = 0;
                this.updateLamp();
            }
        }
    }

    addCustomer(c) {
        this.queue.push(c);
        this.queueContainer.appendChild(c.element);
        this.updateQueueVisuals();
    }

    updateQueueVisuals() {
        this.countEl.innerText = this.queue.length + (this.currentCustomer ? 1 : 0);
        // Force reflow/order if needed, but appendChild usually handles it for new ones.
        // If current customer is handled separate from queue array:
        if (this.currentCustomer && this.currentCustomer.element.parentNode !== this.queueContainer) {
            this.queueContainer.prepend(this.currentCustomer.element);
        }
    }

    remove() {
        this.element.remove();
        // Dump customers back to game? Or they leave angry?
        // Let's say they leave angry.
        this.queue.forEach(c => this.game.customerLeavesAngry(c));
        if (this.currentCustomer) this.game.customerLeavesAngry(this.currentCustomer);
    }
}

class Game {
    constructor() {
        this.lastTime = 0;
        this.simulationTime = 0; // Accumulated scaled time
        this.simulationTime = 0; // Accumulated scaled time
        this.paused = true;
        this.gameOver = false;
        this.speed = 1;

        // Location Data
        this.locationType = 'suburb'; // Default
        this.marketSize = 15; // Max customers/min (Potential)
        this.rentCost = 50; // Initial setup cost difference? Or daily rent?

        // Game Balance Constants
        this.CASHIER_WAGE_PER_SEC = 1; // Cost per second per cashier
        this.REVENUE_PER_CUSTOMER = 20; // Money gained per happy customer

        // Dynamic Mechanics
        this.popularity = 100; // Starts at 100%

        // Stats
        this.money = 1000;
        this.stats = {
            totalCustomersGenerated: 0,
            happyCustomers: 0,
            angryCustomers: 0,
            totalWaitTime: 0,
            totalWages: 0,
            totalLostMoney: 0,
            potentialRevenue: 0
        }

        this.customers = []; // Only those looking for queue? 
        // Actually simplest: customers enter system, immediately pick queue.
        // So this list might be redundant if they are in queues. 
        // But handy for global updates if we had wandering customers.

        this.cashiers = [];
        this.maxCashiers = 12;

        this.lastSpawn = 0;

        // Data Logging
        this.history = {
            times: [],
            money: [],
            income: [],
            wages: [],
            netFlow: [], // New for Flow Chart
            population: [],
            lost: []
        };

        // Rolling Window for Income Display
        this.moneyHistory = [];

        this.logTimer = 0;

        // UI Refs
        this.moneyDisplay = document.getElementById('money-display');
        this.incomeFlow = document.getElementById('income-flow');
        this.popDisplay = document.getElementById('popularity-display');

        this.initControls();
        this.initCharts();

        // Initial Cashier
        this.addCashier();

        // Start Loop
        requestAnimationFrame((t) => this.loop(t));
    }

    initControls() {
        document.getElementById('btn-play').onclick = () => { this.paused = false; this.lastTime = performance.now(); };
        document.getElementById('btn-pause').onclick = () => { this.paused = true; };
        document.getElementById('btn-reset').onclick = () => location.reload();

        const speedBtn = document.getElementById('btn-speed');
        speedBtn.onclick = () => {
            if (this.speed === 1) this.speed = 2;
            else if (this.speed === 2) this.speed = 5;
            else if (this.speed === 5) this.speed = 25;
            else if (this.speed === 25) this.speed = 1000;
            else this.speed = 1;
            speedBtn.innerText = `⚡ x${this.speed}`;
        };

        document.getElementById('btn-add-cashier').onclick = () => this.addCashier();
        document.getElementById('btn-remove-cashier').onclick = () => this.removeCashier();

        // Modals
        const helpModal = document.getElementById('help-modal');
        const projModal = document.getElementById('projection-modal');
        const btnHelp = document.getElementById('btn-help');
        const btnProj = document.getElementById('btn-projection');

        // Close buttons (assuming they share class .close-modal)
        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.onclick = () => {
                if (helpModal) helpModal.style.display = 'none';
                if (projModal) projModal.style.display = 'none';
                const locModal = document.getElementById('location-modal');
                if (locModal) locModal.style.display = 'none';
            };
        });

        if (btnHelp && helpModal) {
            btnHelp.onclick = () => helpModal.style.display = 'flex';
        }

        if (btnProj && projModal) {
            btnProj.onclick = () => {
                this.updateProjectionUI();
                projModal.style.display = 'flex';
            };
        }

        window.onclick = (event) => {
            if (event.target == helpModal) helpModal.style.display = 'none';
            if (event.target == projModal) projModal.style.display = 'none';
        };
    }

    // Helper for Factorial
    factorial(n) {
        if (n === 0 || n === 1) return 1;
        let result = 1;
        for (let i = 2; i <= n; i++) result *= i;
        return result;
    }

    calculateMMS(lambda, mu, s) {
        const rho = lambda / (s * mu);

        if (rho >= 1) {
            return {
                rho: rho * 100,
                L: Infinity,
                W: Infinity,
                Lq: Infinity,
                Wq: Infinity,
                unstable: true
            };
        }

        // Calculate P0
        let sum = 0;
        for (let n = 0; n < s; n++) {
            sum += Math.pow(lambda / mu, n) / this.factorial(n);
        }
        sum += (Math.pow(lambda / mu, s) / this.factorial(s)) * (1 / (1 - rho));
        const P0 = 1 / sum;

        // Calculate Lq
        const Lq = (P0 * Math.pow(lambda / mu, s) * rho) / (this.factorial(s) * Math.pow(1 - rho, 2));

        // Calculate Wq, W, L
        const Wq = Lq / lambda; // minutes (if lambda is per minute)
        const W = Wq + (1 / mu);
        const L = Lq + (lambda / mu); // Little's Law

        return {
            rho: rho * 100,
            L: L,
            W: W * 60, // Convert mins to seconds for display if calculated in mins
            Lq: Lq,
            Wq: Wq * 60,
            unstable: false
        };
    }

    updateProjectionUI() {
        // 1. Get Current Parameters
        const overhead = Math.max(0, (this.cashiers.length - 2) * 0.05);
        const avgItems = 20;
        const scanTime = (500 + (avgItems * 100)) * (1 + overhead);
        const payTime = 3000;
        const totalTimeMs = scanTime + payTime;

        const mu = 60000 / totalTimeMs; // Cust per minute per cashier

        // Lambda (Arrival Rate)
        const lambda = this.marketSize * (this.popularity / 100);
        const s = this.cashiers.length;

        // 2. Calculate M/M/s
        const result = this.calculateMMS(lambda, mu, s);

        // 3. Update DOM
        const elTheoL = document.getElementById('proj-theo-l');
        const elTheoW = document.getElementById('proj-theo-w');
        const elTheoRho = document.getElementById('proj-theo-rho');
        const elMsg = document.getElementById('stability-msg');

        // Theoreticals
        const theoreticalRevenuePerMin = lambda * this.REVENUE_PER_CUSTOMER;
        const theoreticalWagePerMin = s * this.CASHIER_WAGE_PER_SEC * 60;
        const netProfitPerMin = theoreticalRevenuePerMin - theoreticalWagePerMin;

        const financialHTML = `
            <div class="proj-financials" style="margin-top: 15px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 10px;">
                <h3>💰 Proyección Financiera (por minuto)</h3>
                <p>Ingresos Esp.: <span style="color: #4CAF50">+$${theoreticalRevenuePerMin.toFixed(0)}</span></p>
                <p>Gastos Esp.: <span style="color: #f44336">-$${theoreticalWagePerMin.toFixed(0)}</span></p>
                <p>Neto: <span style="color: ${netProfitPerMin >= 0 ? '#4CAF50' : '#f44336'}">${netProfitPerMin >= 0 ? '+' : ''}$${netProfitPerMin.toFixed(0)}</span></p>
            </div>
        `;

        if (result.unstable) {
            elTheoL.innerText = "∞";
            elTheoW.innerText = "∞";
            elTheoRho.innerText = result.rho.toFixed(1);
            elMsg.innerText = "⚠️ SISTEMA INESTABLE (ρ > 100%)";
            elMsg.style.color = "#f44336";
        } else {
            elTheoL.innerText = result.L.toFixed(2);
            elTheoW.innerText = result.W.toFixed(1); // Seconds
            elTheoRho.innerText = result.rho.toFixed(1);
            elMsg.innerText = "✅ ESTABLE";
            elMsg.style.color = "#4CAF50";
        }

        // Update Financials Display
        let finContainer = document.getElementById('proj-financials');
        if (finContainer) {
            finContainer.innerHTML = `
                <p>Ingresos: <span class="success">+$${theoreticalRevenuePerMin.toFixed(0)}/min</span></p>
                <p>Salarios: <span class="danger">-$${theoreticalWagePerMin.toFixed(0)}/min</span></p>
                <p class="net">Neto: <span class="${netProfitPerMin >= 0 ? 'success' : 'danger'}">$${netProfitPerMin.toFixed(0)}/min</span></p>
            `;
        }
    }

    initCharts() {
        if (typeof Chart === 'undefined') return;

        const commonOptions = {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { ticks: { color: '#888' }, grid: { color: '#333' } },
                y: { ticks: { color: '#888' }, grid: { color: '#333' } }
            },
            plugins: { legend: { labels: { color: '#fff' } } },
            animation: false // Performance
        };

        const ctx2 = document.getElementById('populationChart').getContext('2d');
        this.popChart = new Chart(ctx2, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    { label: 'Total Clientes Histórico', data: [], borderColor: '#2196F3', tension: 0.1 },
                    { label: 'Clientes Perdidos', data: [], borderColor: '#ff9800', tension: 0.1 }
                ]
            },
            options: { ...commonOptions, plugins: { ...commonOptions.plugins, title: { display: true, text: 'Población Histórica', color: '#fff' } } }
        });

        const ctx3 = document.getElementById('balanceChart').getContext('2d');
        this.balanceChart = new Chart(ctx3, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    { label: 'Dinero Neto ($)', data: [], borderColor: '#FFEB3B', tension: 0.1, fill: true, backgroundColor: 'rgba(255, 235, 59, 0.1)' }
                ]
            },
            options: { ...commonOptions, plugins: { ...commonOptions.plugins, title: { display: true, text: 'Tendencia de Capital', color: '#fff' } } }
        });

        const ctx4 = document.getElementById('flowChart').getContext('2d');
        this.flowChart = new Chart(ctx4, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    { label: 'Ingresos Ventas', data: [], borderColor: '#4CAF50', tension: 0.1 },
                    { label: 'Egresos (Salarios + Multas)', data: [], borderColor: '#f44336', tension: 0.1 },
                    { label: 'Proyección Sin Pérdidas', data: [], borderColor: '#9e9e9e', borderDash: [5, 5], tension: 0.1 }
                ]
            },
            options: { ...commonOptions, plugins: { ...commonOptions.plugins, title: { display: true, text: 'Flujo de Caja (Acumulado)', color: '#fff' } } }
        });
    }

    addCashier() {
        if (this.money < 50) return; // Hiring Cost check

        if (this.cashiers.length < this.maxCashiers) {
            this.money -= 50; // Hiring Cost
            this.stats.totalLostMoney += 50; // Track as expense

            const cashier = new Cashier(this.cashiers.length + 1, this);
            this.cashiers.push(cashier);
            // Render logic is handled in Cashier constructor now for simplicity 
            // or re-renderLoop? Cashier adds itself to DOM in constructor.
        }
    }

    removeCashier() {
        if (this.cashiers.length > 1) {
            const cashier = this.cashiers.pop();
            cashier.remove();
        }
    }

    spawnCustomer() {
        const c = new Customer(this.stats.totalCustomersGenerated + 1, this);
        this.stats.totalCustomersGenerated++;
        this.stats.potentialRevenue += this.REVENUE_PER_CUSTOMER;

        // Pick optimal queue: Shortest queue (fewest people)
        // Advanced: Shortest *Items*? Just people for now.
        let bestCashier = this.cashiers[0];
        let minQLen = Infinity;

        this.cashiers.forEach(cashier => {
            const len = cashier.queue.length + (cashier.currentCustomer ? 1 : 0);
            if (len < minQLen) {
                minQLen = len;
                bestCashier = cashier;
            }
        });

        if (bestCashier) {
            bestCashier.addCustomer(c);
        } else {
            // No cashiers? (Shouldn't happen min 1). 
        }
    }

    completeCustomer(c) {
        this.stats.happyCustomers++;
        this.money += this.REVENUE_PER_CUSTOMER;

        // Track Wait
        const wait = this.simulationTime - c.entryTime;
        this.stats.totalWaitTime += wait;

        // c.element.remove(); // Handled by refresh or queue visual update
        c.element.remove();

        // Reduce popularity slightly if they waited too long?
        // Increase if fast?
        // Simpler: Served = +1 Popularity.
        this.popularity = Math.min(100, this.popularity + 1);
    }

    customerLeavesAngry(c) {
        if (c.element.parentNode) {
            // Show Feedback
            const fb = document.createElement('div');
            fb.className = 'angry-feedback';
            fb.innerText = '😡';
            fb.style.left = c.element.offsetLeft + 'px';
            fb.style.top = c.element.offsetTop + 'px';
            document.getElementById('cashier-zone').appendChild(fb);
            setTimeout(() => fb.remove(), 1000);

            c.element.remove();
        }

        // Remove from queue logic
        // This is tricky if it's in middle of queue array.
        // We need to find which cashier owns it.
        // But for MVG (Min Viable Game), let's assume update() handles removal from array?
        // Actually Customer.update() calls this. 
        // We need to tell the cashier to remove it from their queue array.

        // Brute force search
        this.cashiers.forEach(cashier => {
            const idx = cashier.queue.indexOf(c);
            if (idx !== -1) {
                cashier.queue.splice(idx, 1);
                cashier.updateQueueVisuals();
            }
            if (cashier.currentCustomer === c) {
                // Reneging while being served? Rare but possible.
                cashier.currentCustomer = null;
                cashier.state = 'IDLE';
                cashier.updateQueueVisuals();
            }
        });

        this.stats.angryCustomers++;
        this.stats.totalLostMoney += this.REVENUE_PER_CUSTOMER; // Opportunity Cost

        // Track Wait (Full patience duration)
        const wait = this.simulationTime - c.entryTime;
        this.stats.totalWaitTime += wait;

        // Popularity Hit
        this.popularity = Math.max(0, this.popularity - 10);
    }

    updateTheoryUI() {
        // IDs: val-lambda, val-mu, val-rho, val-share, val-l, val-w

        // 1. Lambda (Arrivals/min)
        const lambda = this.marketSize * (this.popularity / 100);
        document.getElementById('val-lambda').innerText = lambda.toFixed(1);

        // 2. Mu (Service/min)
        // Avg service time ~5.5s -> ~10.9/min
        // We can calculate dynamic avg based on current staff overhead? 
        // Or just theoretical constant for display.
        const overhead = Math.max(0, (this.cashiers.length - 2) * 0.05);
        const avgItems = 20;
        const scanTime = (500 + (avgItems * 100)) * (1 + overhead);
        const payTime = 3000;
        const totalTimeMs = scanTime + payTime;
        const mu = 60000 / totalTimeMs;
        document.getElementById('val-mu').innerText = mu.toFixed(1);

        // 3. Rho (Utilization)
        const s = this.cashiers.length;
        const rho = (lambda / (s * mu)) * 100;
        const elRho = document.getElementById('val-rho');
        elRho.innerText = rho.toFixed(1) + '%';

        // Color code Rho
        if (rho > 100) elRho.style.color = '#f44336'; // Red
        else if (rho > 80) elRho.style.color = '#ff9800'; // Orange
        else elRho.style.color = '#4CAF50'; // Green

        // 4. Market Share (M)
        // Let's use Popularity as proxy for Market Share % of max potential
        document.getElementById('val-share').innerText = Math.floor(this.popularity) + '%';

        // 5. L (Customers in System)
        // Queued + Being Served
        let totalCustomers = 0;
        this.cashiers.forEach(c => {
            totalCustomers += c.queue.length;
            if (c.currentCustomer) totalCustomers++;
        });
        document.getElementById('val-l').innerText = totalCustomers;

        // 6. W (Avg Wait Time)
        // Use historical avg
        // TotalWaitTime is accumulated ms.
        // We need total finished customers to get avg.
        // this.stats.happyCustomers + this.stats.angryCustomers?
        // But angry customers wait full patience.
        const finished = this.stats.happyCustomers + this.stats.angryCustomers;
        const avgWaitS = finished > 0 ? (this.stats.totalWaitTime / finished / 1000) : 0;
        // Wait, we aren't tracking totalWaitTime in update() yet!
        // We need to accumulate it.
        // Actually, easiest is just current W? Or historical?
        // Dashboard usually implies realtime status or accumulated avg.
        // Let's use "Current Max Wait" or "Last Customer Wait"?
        // Better: Recent Moving Average?
        // Or just accumulated global avg.
        document.getElementById('val-w').innerText = avgWaitS.toFixed(1);
    }

    updateUI() {
        this.moneyDisplay.innerText = `$${Math.floor(this.money)}`;
        this.popDisplay.innerText = `${Math.floor(this.popularity)}%`;

        // Update Efficiency Display
        const overhead = Math.max(0, (this.cashiers.length - 1) * 0.08);
        const efficiency = Math.max(0, 100 - (overhead * 100)); // Approx 
        // Actual speed factor is 1/(1+overhead). 
        // But let's show "100%" base. If 8% overhead, show 92%?
        // Or simpler: just overhead %?
        // Let's show "Eficiencia: XX%"
        // If overhead = 0.5 (50%), speed is 1.5x slower.
        // Let's display 1 / (1+overhead) * 100 as Real Efficiency.
        const realEff = (1 / (1 + overhead)) * 100;

        const effEl = document.getElementById('mgmt-efficiency');
        if (effEl) {
            effEl.innerText = `(Efic: ${realEff.toFixed(0)}%)`;
            effEl.style.color = realEff < 70 ? '#f44336' : (realEff < 90 ? '#ff9800' : '#4CAF50');
        }

        // Calculate Average Money Flow - Sample once per sim second
        if (this.lastMoneySampleTime === undefined) this.lastMoneySampleTime = this.simulationTime;

        if (this.simulationTime - this.lastMoneySampleTime >= 1000) {
            this.moneyHistory.push({ t: this.simulationTime, m: this.money });
            this.lastMoneySampleTime = this.simulationTime;

            // Prune strictly to 60 samples (or time window) (Last 60s)
            // If strictly 60 ticks: while length > 61 (to keep 60 intervals)
            const windowSize = 60000;
            while (this.moneyHistory.length > 0 && (this.simulationTime - this.moneyHistory[0].t > windowSize)) {
                this.moneyHistory.shift();
            }
        }

        let flowPerSec = 0;
        if (this.moneyHistory.length > 1) { // Need at least 2 points
            const oldest = this.moneyHistory[0];
            const newest = this.moneyHistory[this.moneyHistory.length - 1];
            const dt = (newest.t - oldest.t) / 1000; // in seconds (should be approx 60 at steady state)

            if (dt > 0) {
                flowPerSec = (newest.m - oldest.m) / dt;
            }
        } else {
            // Fallback
            flowPerSec = -(this.cashiers.length * this.CASHIER_WAGE_PER_SEC);
        }

        const absFlow = Math.abs(flowPerSec);
        const displaySign = flowPerSec >= 0 ? '+' : '-';

        this.incomeFlow.innerText = `(${displaySign}$${Math.round(absFlow)}/s)`;
        this.incomeFlow.style.color = flowPerSec >= 0 ? '#4CAF50' : '#f44336';

        this.updateTheoryUI();
    }

    updateCharts() {
        if (!this.popChart) return;

        // Add data point
        const timeLabel = new Date(this.simulationTime).toISOString().substr(14, 5); // MM:SS
        const realRevenue = this.money - 1000 + this.stats.totalWages;

        this.popChart.data.labels.push(timeLabel);
        this.popChart.data.datasets[0].data.push(this.stats.totalCustomersGenerated);
        this.popChart.data.datasets[1].data.push(this.stats.angryCustomers);

        this.balanceChart.data.labels.push(timeLabel);
        this.balanceChart.data.datasets[0].data.push(this.money);

        // Flow Chart
        this.flowChart.data.labels.push(timeLabel);
        this.flowChart.data.datasets[0].data.push(realRevenue);
        this.flowChart.data.datasets[1].data.push(this.stats.totalWages + this.stats.totalLostMoney); // Total "Bad" flow
        this.flowChart.data.datasets[2].data.push(this.stats.potentialRevenue); // Projection

        if (this.popChart.data.labels.length > 30) {
            this.popChart.data.labels.shift();
            this.popChart.data.datasets[0].data.shift();
            this.popChart.data.datasets[1].data.shift();

            this.balanceChart.data.labels.shift();
            this.balanceChart.data.datasets[0].data.shift();

            this.flowChart.data.labels.shift(); // Shift all
            this.flowChart.data.datasets[0].data.shift();
            this.flowChart.data.datasets[1].data.shift();
            this.flowChart.data.datasets[2].data.shift();
        }

        this.popChart.update();
        this.balanceChart.update();
        this.flowChart.update();
    }

    updateSimulation(dt) {
        if (this.gameOver) return;
        this.simulationTime += dt;

        const wageCost = (this.cashiers.length * this.CASHIER_WAGE_PER_SEC) * (dt / 1000);
        this.money -= wageCost;
        this.stats.totalWages += wageCost;

        // Check Bankruptcy or Market Failure
        if (this.money < 0 && !this.gameOver) {
            this.triggerGameOver('money');
            return;
        }
        if (this.popularity <= 0 && !this.gameOver) {
            this.triggerGameOver('popularity');
            return;
        }

        // 2. Spawning (Poisson Process)
        const marketRatePerMin = this.marketSize * (this.popularity / 100);
        let meanInterval = Infinity;

        if (marketRatePerMin > 0) {
            meanInterval = 60000 / marketRatePerMin;
        }

        // Initial setup for next spawn or update interval driven
        if (this.nextSpawnRelative === undefined) this.nextSpawnRelative = 0;

        // If we don't have a next target, set one based on mean
        if (this.nextSpawnRelative <= 0 && meanInterval !== Infinity) {
            this.nextSpawnRelative = -Math.log(Math.random()) * meanInterval;
        }

        // Countdown
        if (meanInterval !== Infinity) {
            this.nextSpawnRelative -= dt;

            // Handle multiple spawns if dt is huge relative to meanInterval?
            // With sub-stepping (dt limit), this while loop is less critical but good for robustness
            while (this.nextSpawnRelative <= 0) {
                this.spawnCustomer();
                // New random interval
                this.nextSpawnRelative += -Math.log(Math.random()) * meanInterval;
            }
        }

        // 3. Update Entities
        this.cashiers.forEach(c => c.update(dt));
        // this.customers.forEach(c => c.update(dt)); // Need to update angry timeout if separate?
        // Actually Customer.update handles patience.
        // But we need to iterate ALL customers.
        // Since we didn't keep a global list well maintained (pushed to queues), 
        // we should iterate cashiers queues + serving.
        // OR better: keep a master list 'this.customers' and clean it up.
        // My restore logic above doesn't fully manage 'this.customers' array for updates.
        // Let's rely on Cashier.queue for updates? 
        // No, Cashier updates its own queue? No, Cashier.update() handles service logic.
        // Who handles patience decay for queued customers?
        // Cashier.update does NOT iterate queue.
        // So we MUST iterate queues here.

        this.cashiers.forEach(cashier => {
            cashier.queue.forEach(c => c.update(dt));
            if (cashier.currentCustomer) cashier.currentCustomer.update(dt);
        });
    }

    loop(timestamp) {
        if (!this.lastTime) this.lastTime = timestamp;
        let deltaTime = timestamp - this.lastTime;
        this.lastTime = timestamp;

        if (this.paused) {
            requestAnimationFrame((t) => this.loop(t));
            return;
        }

        if (deltaTime > 100) deltaTime = 100; // Cap max delta

        // Apply Speed Multiplier
        let scaledDelta = deltaTime * this.speed;

        // Sub-stepping
        const MAX_STEP = 200;

        while (scaledDelta > 0) {
            const step = Math.min(scaledDelta, MAX_STEP);
            this.updateSimulation(step);
            scaledDelta -= step;
        }

        this.updateUI();

        // Logging / Charts
        this.logTimer += deltaTime;
        if (this.logTimer > 1000) {
            this.updateCharts();
            this.logTimer = 0;
        }

        requestAnimationFrame((t) => this.loop(t));
    }

    triggerGameOver(reason = 'money') {
        this.gameOver = true;
        this.paused = true;

        const modal = document.getElementById('game-over-modal');
        const title = modal.querySelector('h2');
        const reasonText = modal.querySelector('p');
        const timeVal = document.getElementById('survived-time');

        // Format Time
        const minutes = Math.floor((this.simulationTime / 1000) / 60);
        const seconds = Math.floor((this.simulationTime / 1000) % 60);
        timeVal.innerText = `${minutes}m ${seconds}s`;

        if (reason === 'money') {
            title.innerText = '💸 BANCARROTA';
            reasonText.innerHTML = 'Te has quedado sin dinero.<br>El supermercado ha cerrado sus puertas.';
        } else if (reason === 'popularity') {
            title.innerText = '📉 REPUTACIÓN DESTRUIDA';
            reasonText.innerHTML = 'Nadie quiere comprar en tu tienda.<br>El mercado te ha expulsado.';
        }

        modal.style.display = 'flex';
    }

    resetGame() {
        this.money = 1000;
        this.popularity = 100;
        this.simulationTime = 0;
        this.gameOver = false;
        this.paused = true;

        // Hide modal
        document.getElementById('game-over-modal').style.display = 'none';

        // Clear entities
        this.cashiers.forEach(c => c.element.remove());
        this.cashiers = [];
        // Add 1 initial
        this.addCashier();

        this.customers.forEach(c => c.element.remove());
        this.customers = [];

        // Reset Stats
        this.stats = {
            totalCustomersGenerated: 0,
            happyCustomers: 0,
            angryCustomers: 0,
            totalWaitTime: 0,
            totalWages: 0,
            totalLostMoney: 0,
            potentialRevenue: 0
        };

        // Reset Charts
        this.history = { times: [], money: [], income: [], wages: [], netFlow: [], population: [], lost: [] };
        // Reset ChartJS data needs explicit reset or just let updateCharts handle it?
        // Better to clear charts.
        if (this.popChart) {
            this.popChart.data.labels = [];
            this.popChart.data.datasets.forEach(d => d.data = []);
            this.popChart.update();
        }
        if (this.balanceChart) {
            this.balanceChart.data.labels = [];
            this.balanceChart.data.datasets.forEach(d => d.data = []);
            this.balanceChart.update();
        }
        if (this.flowChart) {
            this.flowChart.data.labels = [];
            this.flowChart.data.datasets.forEach(d => d.data = []);
            this.flowChart.update();
        }

        this.updateUI();
    }
}

// Global Game Instance
let game;

// Init
window.onload = () => {
    game = new Game();
    // Show location modal
    const locModal = document.getElementById('location-modal');
    if (locModal) locModal.style.display = 'flex';
};

// Global Helper for HTML onclick
window.selectLocation = (type) => {
    if (!game) return;

    if (type === 'rural') {
        game.marketSize = 5;
        game.rentCost = 20;
    } else if (type === 'suburb') {
        game.marketSize = 15;
        game.rentCost = 50;
    } else if (type === 'downtown') {
        game.marketSize = 40;
        game.rentCost = 100;
    }

    // Set location visually or logic
    game.locationType = type;

    // Hide Modal
    document.getElementById('location-modal').style.display = 'none';

    // Start Game (Unpause?)
    // game.paused = false; // Let user start manually? 
    // Usually better to start paused so they can prepare.
    // But maybe unpause for instant action? 
    // Let's keep paused as per requirement "Start Simulation in Paused State".
};

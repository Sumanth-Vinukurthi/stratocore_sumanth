import { Component, AfterViewInit, ViewChild, ElementRef, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Chart, registerables } from 'chart.js';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';

Chart.register(...registerables);

interface DashboardResponse {
  dashboard_data?: {
    backend?: Record<string, number>;
    chat?: Record<string, number>;
    documents?: Record<string, number>;
    retrieval?: Record<string, number>;
    llm?: Record<string, number>;
    guardrails?: Record<string, number>;
    feedback?: Record<string, number>;
  };
}

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './analytics.html',
  styleUrls: ['./analytics.css']
})
export class Analytics implements AfterViewInit, OnDestroy {
  title = 'Analytics Overview';

  @ViewChild('performanceChart') performanceChart!: ElementRef<HTMLCanvasElement>;
  @ViewChild('failureChart') failureChart!: ElementRef<HTMLCanvasElement>;

  @ViewChild('backendChart') backendChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('chatChart') chatChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('retrievalChart') retrievalChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('llmChart') llmChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('guardrailsChart') guardrailsChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('feedbackChart') feedbackChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('documentsChart') documentsChartRef!: ElementRef<HTMLCanvasElement>;

  private charts: Chart[] = [];
  private fetchSub?: Subscription;

  loading = false;
  dashboardLoaded = false;
  lastFetchedAt?: string;

  // ==========================================================
  // LIVE KPI STATE
  // ==========================================================

  animatedTotalRequests = 0;

  successfulRequests = 0;

  successRate = 0;

  retrievalCalls = 0;

  llmCalls = 0;

  documentsUploaded = 0;

  guardrailCalls = 0;

  entityCalls = 0;

  ragGenerationCalls = 0;

  analyticsInsight = 'Telemetry is being analyzed...';

  private apiUrl = 'http://localhost:8000/dashboard';

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}

  ngAfterViewInit() {

    this.createPerformanceChart();
    this.createFailureChart();

    this.loadDashboard();
  }

  ngOnDestroy() {
    this.fetchSub?.unsubscribe();
    this.destroyAllCharts();
  }

  loadDashboard() {

    if (this.loading) {
      return;
    }

    this.loading = true;

    this.fetchSub = this.http
      .get<DashboardResponse>(this.apiUrl)
      .pipe(

        finalize(() => {

          this.loading = false;

        })

      )
      .subscribe({

        next: (res: DashboardResponse) => {

          const d = res.dashboard_data;

          const backend =
            d?.backend ?? {};

          const chat =
            d?.chat ?? {};

          const documents =
            d?.documents ?? {};

          const retrieval =
            d?.retrieval ?? {};

          const llm =
            d?.llm ?? {};

          const guardrails =
            d?.guardrails ?? {};

          const feedback =
            d?.feedback ?? {};


          // --------------------------------------------------
          // Data successfully received
          // --------------------------------------------------

          this.dashboardLoaded = true;

          this.lastFetchedAt =
            new Date().toLocaleTimeString();


          // --------------------------------------------------
          // Update KPIs
          // --------------------------------------------------

          this.updateKpis(
            backend,
            chat,
            documents,
            retrieval,
            llm,
            guardrails
          );


          // --------------------------------------------------
          // Update charts
          // --------------------------------------------------

          this.renderBackend(backend);

          this.renderChat(chat);

          this.renderRetrieval(retrieval);

          this.renderLLM(llm);

          this.renderGuardrails(guardrails);

          this.renderFeedback(feedback);

          this.renderDocuments(documents);

          this.loading = false;

          this.cdr.detectChanges();


          console.log(
            'Analytics dashboard loaded successfully'
          );

        },

        error: (error) => {

          console.error(
            'Failed to fetch dashboard:',
            error
          );

          this.dashboardLoaded = false;

        }

      });
  }

  // --- static charts ---
  private createPerformanceChart() {

    const ctx = this.performanceChart?.nativeElement;

    if (!ctx) return;


    const labels = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May'
    ];

    const data = [
      92,
      88,
      95,
      90,
      93
    ];


    const chart = new Chart(ctx, {

      type: 'line',

      data: {

        labels,

        datasets: [{

          label: 'Efficiency %',

          data,

          borderColor: '#2563eb',

          backgroundColor:
            'rgba(37,99,235,.08)',

          borderWidth: 3,

          pointRadius: 4,

          pointHoverRadius: 7,

          pointBackgroundColor: '#ffffff',

          pointBorderColor: '#2563eb',

          pointBorderWidth: 2,

          pointHoverBackgroundColor: '#2563eb',

          pointHoverBorderColor: '#ffffff',

          pointHoverBorderWidth: 3,

          tension: 0.35,

          fill: true

        }]

      },


      options: {

        responsive: true,

        maintainAspectRatio: false,

        animation: this.chartAnimation(),

        interaction: {

          mode: 'index',

          intersect: false

        },


        scales: {

          x: {

            grid: {

              display: false

            },

            ticks: {

              color:
                'rgba(71,85,105,.75)',

              font: {

                size: 10

              }

            }

          },


          y: {

            min: 85,

            max: 100,

            beginAtZero: false,

            grid: {

              color:
                'rgba(148,163,184,.14)',

            },

            ticks: {

              stepSize: 2,

              color:
                'rgba(71,85,105,.75)',

              font: {

                size: 10

              },

              callback: (value) =>
                `${value}%`

            }

          }

        },


        plugins: {

          legend: {

            position: 'top',

            align: 'center',

            labels: {

              usePointStyle: true,

              pointStyle: 'circle',

              padding: 16,

              font: {

                size: 10

              }

            }

          },


          tooltip: {

            enabled: true,

            displayColors: true,

            backgroundColor:
              'rgba(15,23,42,.92)',

            titleColor: '#ffffff',

            bodyColor: '#e2e8f0',

            borderColor:
              'rgba(255,255,255,.12)',

            borderWidth: 1,

            padding: 10,

            cornerRadius: 8,

            callbacks: {

              title: (items) => {

                if (!items.length) {
                  return '';
                }

                return items[0].label || '';

              },


              label: (context) => {

                const value =
                  Number(context.raw) || 0;

                return ` Efficiency: ${value}%`;

              }

            }

          }

        }

      }

    });


    this.charts.push(chart);

  }


    private updateKpis(
      backend: Record<string, number>,
      chat: Record<string, number>,
      documents: Record<string, number>,
      retrieval: Record<string, number>,
      llm: Record<string, number>,
      guardrails: Record<string, number>
    ) {

      const total =
        backend['total_requests'] ?? 0;

      const successful =
        backend['successful_requests'] ?? 0;

      const failed =
        backend['failed_requests'] ?? 0;


      this.successfulRequests = successful;

      this.successRate =
        total > 0
          ? Number(((successful / total) * 100).toFixed(1))
          : 0;


      this.retrievalCalls =
        (retrieval['vector_searches'] ?? 0) +
        (retrieval['graph_searches'] ?? 0) +
        (retrieval['tool_calls'] ?? 0) +
        (retrieval['hybrid_rag_calls'] ?? 0);


      this.llmCalls =
        (llm['guardrail_calls'] ?? 0) +
        (llm['entity_extraction_calls'] ?? 0) +
        (llm['rag_generation_calls'] ?? 0);


      this.documentsUploaded =
        documents['documents_uploaded'] ?? 0;


      this.guardrailCalls =
        llm['guardrail_calls'] ?? 0;


      this.entityCalls =
        llm['entity_extraction_calls'] ?? 0;


      this.ragGenerationCalls =
        llm['rag_generation_calls'] ?? 0;


      this.animateCounter(total);


      this.analyticsInsight =
        this.buildInsight(
          total,
          successful,
          failed,
          retrieval,
          llm,
          guardrails
        );
    }

  
    private animateCounter(target: number) {

      const start =
        this.animatedTotalRequests;

      const difference =
        target - start;

      if (difference === 0) {
        return;
      }

      const duration = 700;

      const startTime =
        performance.now();


      const animate = (currentTime: number) => {

        const progress =
          Math.min(
            (currentTime - startTime) / duration,
            1
          );


        const eased =
          1 - Math.pow(1 - progress, 3);


        this.animatedTotalRequests =
          Math.round(
            start + difference * eased
          );


        if (progress < 1) {

          requestAnimationFrame(animate);

        }

      };


      requestAnimationFrame(animate);
    }

    private buildInsight(
      total: number,
      successful: number,
      failed: number,
      retrieval: Record<string, number>,
      llm: Record<string, number>,
      guardrails: Record<string, number>
    ): string {

      if (total === 0) {

        return 'No operational telemetry has been recorded yet.';
      }


      const success =
        (successful / total) * 100;


      const vector =
        retrieval['vector_searches'] ?? 0;

      const graph =
        retrieval['graph_searches'] ?? 0;

      const tools =
        retrieval['tool_calls'] ?? 0;

      const rag =
        llm['rag_generation_calls'] ?? 0;


      const securityEvents =
        (guardrails['prompt_injection_or_jailbreak'] ?? 0) +
        (guardrails['toxicity_detected'] ?? 0) +
        (guardrails['profanity_detected'] ?? 0);


      if (securityEvents > 0) {

        return `${securityEvents} security-related guardrail event${securityEvents > 1 ? 's' : ''} detected. Review the security telemetry before the next demo run.`;
      }


      if (success >= 98) {

        return `Platform health is excellent with a ${success.toFixed(1)}% request success rate across ${total.toLocaleString()} operations.`;
      }


      if (failed > successful * 0.25) {

        return `Failure activity is elevated: ${failed.toLocaleString()} failed operations are currently recorded.`;
      }


      if (graph > 0 && vector > 0) {

        return `Hybrid knowledge retrieval is active, combining ${vector} vector searches with ${graph} graph searches.`;
      }


      if (rag > 0) {

        return `The RAG generation layer has produced ${rag.toLocaleString()} grounded responses from the current knowledge pipeline.`;
      }


      if (tools > 0) {

        return `Tool-assisted retrieval is active with ${tools.toLocaleString()} tool operations recorded.`;
      }


      return `StratoCore is operating normally with ${total.toLocaleString()} backend requests processed.`;
    }


  private createFailureChart() {

    const ctx = this.failureChart?.nativeElement;

    if (!ctx) return;


    const labels = [
      'Motor',
      'Pump',
      'Conveyor',
      'Sensor'
    ];


    const data = [
      35,
      25,
      20,
      20
    ];


    const colors = [
      '#ef4444',
      '#f59e0b',
      '#10b981',
      '#3b82f6'
    ];


    const chart = new Chart(ctx, {

      type: 'doughnut',

      data: {

        labels,

        datasets: [{

          label: 'Failures',

          data,

          backgroundColor: colors,

          borderColor:
            'rgba(255,255,255,0.95)',

          borderWidth: 2,

          hoverOffset: 14,

          hoverBorderWidth: 3,

          hoverBorderColor: '#ffffff'

        }]

      },


      options: {

        responsive: true,

        maintainAspectRatio: false,

        animation: this.doughnutAnimation(),

        interaction: {

          mode: 'nearest',

          intersect: true

        },


        plugins: {

          title: {

            display: true,

            text: 'Failure Distribution'

          },


          legend: {

            position: 'bottom',

            labels: {

              usePointStyle: true,

              pointStyle: 'circle',

              padding: 14,

              font: {

                size: 10

              }

            }

          },


          tooltip: {

            callbacks: {

              title: (items) => {

                if (!items.length) {
                  return '';
                }

                return items[0].label || '';

              },


              label: (context) => {

                const index =
                  context.dataIndex;

                const value =
                  Number(data[index] ?? 0);

                const total =
                  data.reduce(
                    (sum, current) =>
                      sum + current,
                    0
                  );

                const percentage =
                  total > 0
                    ? ((value / total) * 100).toFixed(1)
                    : '0.0';

                return `Failures: ${value} (${percentage}%)`;

              }

            }

          }

        }

      }

    });


    this.charts.push(chart);

  }

  private chartAnimation() {
    return {
      duration: 1100,
      easing: 'easeOutQuart' as const
    };
  }


  private barChartAnimation() {
    return {
      x: {
        duration: 700,
        easing: 'easeOutQuart' as const
      },
      y: {
        duration: 1100,
        easing: 'easeOutBack' as const,
        from: 0
      }
    };
  }


  private doughnutAnimation() {
    return {
      animateRotate: true,
      animateScale: true,
      duration: 1300,
      easing: 'easeOutQuart' as const
    };
  }


  private chartHover() {
    return {
      animationDuration: 250,
      mode: 'nearest' as const,
      intersect: true
    };
  }

    private chartPlugins() {
      return {
        legend: {
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 16,
            font: {
              size: 10
            }
          }
        }
      };
    }

  // --- dashboard renderers (use bracket notation for index signature keys) ---
  private renderBackend(backend: Record<string, number>) {
    this.destroyChartInstance(this.backendChartRef);
    const ctx = this.backendChartRef?.nativeElement;
    if (!ctx) return;

    const successful = backend['successful_requests'] ?? 0;
    const failed = backend['failed_requests'] ?? 0;
    const active = backend['active_sessions'] ?? 0;
    const total = backend['total_requests'] ?? (successful + failed);

    const chart = new Chart(ctx, {
      type: 'doughnut',
      data: {

        labels: [
          'Successful',
          'Failed',
          'Active Sessions'
        ],

        datasets: [{

          data: [
            successful,
            failed,
            active
          ],

          backgroundColor: [
            '#10b981',
            '#ef4444',
            '#2563eb'
          ],

          borderColor:
            'rgba(255,255,255,0.9)',

          borderWidth: 2,

          hoverOffset: 12,

          hoverBorderWidth: 3

        }]

      },

      options: {

        responsive: true,

        maintainAspectRatio: false,

        animation: this.doughnutAnimation(),

        interaction: {
          mode: 'nearest',
          intersect: true
        },

        plugins: {

          title: {
            display: true,
            text: `Backend (Total ${total})`
          },

          legend: {
            position: 'bottom'
          },

          tooltip: {

            callbacks: {

              label: (context) => {

                const value =
                  Number(context.raw) || 0;

                return `${context.label}: ${value.toLocaleString()}`;

              }

            }

          }

        }

      }
    });
    this.charts.push(chart);
  }

  private renderChat(chat: Record<string, number>) {
    this.destroyChartInstance(this.chatChartRef);
    const ctx = this.chatChartRef?.nativeElement;
    if (!ctx) return;

    const labels = ['Total Queries', 'Text Queries', 'Voice Queries', 'Reports', 'Interrupts'];
    const data = [
      chat['total_queries'] ?? 0,
      chat['text_queries'] ?? 0,
      chat['voice_queries'] ?? 0,
      chat['reports_generated'] ?? 0,
      chat['interrupts_triggered'] ?? 0
    ];

    const chart = new Chart(ctx, {
      type: 'bar',
      data: { labels, datasets: [{

          label: 'Chat',

          data,

          backgroundColor: [
            '#2563eb',
            '#60a5fa',
            '#a78bfa',
            '#f59e0b',
            '#ef4444'
          ],

          borderRadius: 8,

          borderSkipped: false,

          hoverBorderWidth: 2,

          hoverBorderColor: '#ffffff'

        }] },
      options: {

        responsive: true,

        maintainAspectRatio: false,

        animation: this.chartAnimation(),

        animations: {
          y: {
            duration: 1000,
            easing: 'easeOutQuart' as const,
            from: 0
          }
        },

        interaction: {
          mode: 'index',
          intersect: false
        },

        scales: {

          y: {

            beginAtZero: true,

            grid: {
              color: 'rgba(148,163,184,.12)'
            }

          },

          x: {

            grid: {
              display: false
            }

          }

        },

        plugins: {

          title: {
            display: true,
            text: 'Chat Activity'
          },

          legend: {
            position: 'bottom'
          },

          tooltip: {

            callbacks: {

              label: (context) => {

                const value =
                  Number(context.raw) || 0;

                return ` ${context.dataset.label}: ${value.toLocaleString()}`;

              }

            }

          }

        }

      }
    });
    this.charts.push(chart);
  }

  private renderRetrieval(retrieval: Record<string, number>) {
    this.destroyChartInstance(this.retrievalChartRef);
    const ctx = this.retrievalChartRef?.nativeElement;
    if (!ctx) return;

    const labels = ['Vector', 'Graph', 'Tool Calls', 'Hybrid RAG', 'Citations'];
    const data = [
      retrieval['vector_searches'] ?? 0,
      retrieval['graph_searches'] ?? 0,
      retrieval['tool_calls'] ?? 0,
      retrieval['hybrid_rag_calls'] ?? 0,
      retrieval['citations_generated'] ?? 0
    ];

    const chart = new Chart(ctx, {
      type: 'bar',
      data: {

        labels,

        datasets: [{

          label: 'Retrieval',

          data,

          backgroundColor: '#8b5cf6',

          borderRadius: 8,

          borderSkipped: false,

          hoverBackgroundColor: '#a78bfa',

          hoverBorderColor: '#ffffff',

          hoverBorderWidth: 2

        }]

      },

      options: {

        responsive: true,

        maintainAspectRatio: false,

        animation: this.chartAnimation(),

        animations: {

          y: {
            duration: 1000,
            easing: 'easeOutQuart' as const,
            from: 0
          }

        },

        interaction: {
          mode: 'index',
          intersect: false
        },

        scales: {

          y: {

            beginAtZero: true,

            grid: {
              color: 'rgba(148,163,184,.12)'
            }

          },

          x: {

            grid: {
              display: false
            }

          }

        },

        plugins: {

          title: {
            display: true,
            text: 'Retrieval'
          },

          legend: {
            position: 'bottom'
          }

        }

      }
    });
    this.charts.push(chart);
  }

  private renderLLM(llm: Record<string, number>) {
    this.destroyChartInstance(this.llmChartRef);
    const ctx = this.llmChartRef?.nativeElement;
    if (!ctx) return;

    const labels = ['Guardrail', 'Entity Extract', 'RAG Gen', 'Retries'];
    const data = [
      llm['guardrail_calls'] ?? 0,
      llm['entity_extraction_calls'] ?? 0,
      llm['rag_generation_calls'] ?? 0,
      llm['retry_count'] ?? 0
    ];

    const chart = new Chart(ctx, {
      type: 'bar',
      data: { labels, datasets: [{

        label: 'LLM',

        data,

        backgroundColor: '#f97316',

        borderRadius: 8,

        borderSkipped: false,

        hoverBackgroundColor: '#fb923c',

        hoverBorderColor: '#ffffff',

        hoverBorderWidth: 2

      }] },
      options: {

        responsive: true,

        maintainAspectRatio: false,

        animation: this.chartAnimation(),

        animations: {

          y: {
            duration: 1000,
            easing: 'easeOutQuart' as const,
            from: 0
          }

        },

        interaction: {
          mode: 'index',
          intersect: false
        },

        scales: {

          y: {

            beginAtZero: true,

            grid: {
              color: 'rgba(148,163,184,.12)'
            }

          },

          x: {

            grid: {
              display: false
            }

          }

        },

        plugins: {

          title: {
            display: true,
            text: 'LLM Activity'
          },

          legend: {
            position: 'bottom'
          }

        }

      }
    });
    this.charts.push(chart);
  }

  private renderGuardrails(guardrails: Record<string, number>) {

    this.destroyChartInstance(this.guardrailsChartRef);

    const ctx = this.guardrailsChartRef?.nativeElement;

    if (!ctx) {
      return;
    }


    const labels = [
      'prompt_injection_or_jailbreak',
      'out_of_scope',
      'toxicity_detected',
      'profanity_detected',
      'pii_masked'
    ];


    const data = labels.map(
      key => Number(guardrails[key] ?? 0)
    );


    const colors = [
      '#ef4444',
      '#f59e0b',
      '#f97316',
      '#10b981',
      '#60a5fa'
    ];


    console.log(
      'Guardrail labels:',
      labels
    );

    console.log(
      'Guardrail data:',
      data
    );


    const chart = new Chart(ctx, {

      type: 'pie',

      data: {

        labels: labels,

        datasets: [{

          label: 'Guardrails',

          data: data,

          backgroundColor: colors,

          borderColor: 'rgba(255,255,255,0.9)',

          borderWidth: 2,

          hoverOffset: 14,

          hoverBorderWidth: 3,

        }]

      },


      options: {

        responsive: true,

        maintainAspectRatio: false,

        animation: this.doughnutAnimation(),

        interaction: {
          mode: 'nearest',
          intersect: true
        },


        plugins: {

          legend: {

            position: 'bottom',

            labels: {

              usePointStyle: true,

              pointStyle: 'circle',

              padding: 12,

              font: {
                size: 10
              }

            }

          },


          title: {

            display: true,

            text: 'Guardrails'

          },


          tooltip: {

            enabled: true,


            callbacks: {

              title: (items) => {

                if (!items.length) {
                  return '';
                }

                const index =
                  items[0].dataIndex;

                return labels[index] ?? '';

              },


              label: (context) => {

                const index =
                  context.dataIndex;

                const label =
                  labels[index] ?? 'Unknown';


                const value =
                  Number(data[index] ?? 0);


                const total =
                  data.reduce(
                    (sum, current) =>
                      sum + current,
                    0
                  );


                const percentage =
                  total > 0
                    ? ((value / total) * 100).toFixed(1)
                    : '0.0';


                return `${label}: ${value} (${percentage}%)`;

              }

            }

          }

        }

      }

    });


    this.charts.push(chart);
  }

  private renderFeedback(feedback: Record<string, number>) {

    this.destroyChartInstance(this.feedbackChartRef);

    const ctx = this.feedbackChartRef?.nativeElement;

    if (!ctx) return;

    const normalizedFeedback: Record<string, number> = {};

    Object.entries(feedback || {}).forEach(([key, value]) => {

      const normalizedKey = key
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

      normalizedFeedback[normalizedKey] =
        Number(value) || 0;

    });


    const getCount = (...keys: string[]) => {

      for (const key of keys) {

        const normalizedKey = key
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '');

        if (normalizedFeedback[normalizedKey] !== undefined) {
          return normalizedFeedback[normalizedKey];
        }

      }

      return 0;
    };


    // Use the actual feedback categories from the platform.
    const labels = [
      'Helpful',
      'Incorrect answer',
      'Hallucination',
      'Missing information',
      'Poor explanation',
      'Others'
    ];


    const data = [

      getCount(
        'helpful'
      ),

      getCount(
        'incorrect_answer',
        'Incorrect answer',
        'incorrectanswer'
      ),

      getCount(
        'hallucination'
      ),

      getCount(
        'missing_information',
        'Missing information',
        'missinginformation'
      ),

      getCount(
        'poor_explanation',
        'Poor explanation',
        'poorexplanation'
      ),

      getCount(
        'other',
        'others'
      )

    ];


    console.log(
      'Feedback telemetry:',
      feedback
    );

    console.log(
      'Normalized feedback:',
      normalizedFeedback
    );

    console.log(
      'Feedback chart data:',
      data
    );


    const chart = new Chart(ctx, {

      type: 'doughnut',

      data: {

        labels,

        datasets: [{

          label: 'Feedback',

          data,

          backgroundColor: [
            '#10b981',
            '#ef4444',
            '#f97316',
            '#f59e0b',
            '#8b5cf6',
            '#64748b'
          ],

          borderColor:
            'rgba(255,255,255,0.9)',

          borderWidth: 2,

          hoverOffset: 14,

          hoverBorderWidth: 3,

        }]

      },

      options: {

        responsive: true,

        maintainAspectRatio: false,

        interaction: {
          mode: 'nearest',
          intersect: true
        },

        plugins: {

          legend: {

            position: 'bottom',

            labels: {

              usePointStyle: true,

              pointStyle: 'circle',

              padding: 10,

              font: {
                size: 9
              }

            }

          },

          title: {

            display: true,

            text: 'User Feedback'

          },

          tooltip: {

            callbacks: {

              label: (context) => {

                const label =
                  context.label || '';

                const value =
                  Number(context.raw) || 0;

                const total =
                  data.reduce(
                    (sum, current) =>
                      sum + current,
                    0
                  );

                const percentage =
                  total > 0
                    ? ((value / total) * 100).toFixed(1)
                    : '0.0';

                return `${label}: ${value} (${percentage}%)`;

              }

            }

          }

        }

      }

    });


    this.charts.push(chart);
  }

  private renderDocuments(documents: Record<string, number>) {
    this.destroyChartInstance(this.documentsChartRef);
    const ctx = this.documentsChartRef?.nativeElement;
    if (!ctx) return;

    const labels = ['Uploaded', 'OCR Processed'];
    const data = [documents['documents_uploaded'] ?? 0, documents['ocr_processed'] ?? 0];

    const chart = new Chart(ctx, {
      type: 'bar',
      data: { labels,  datasets: [{

        label: 'Documents',

        data,

        backgroundColor: [
          '#60a5fa',
          '#34d399'
        ],

        borderRadius: 8,

        borderSkipped: false,

        hoverBorderColor: '#ffffff',

        hoverBorderWidth: 2

      }]},
      options: {

        responsive: true,

        maintainAspectRatio: false,

        animation: this.chartAnimation(),

        animations: {

          y: {
            duration: 1000,
            easing: 'easeOutQuart' as const,
            from: 0
          }

        },

        scales: {

          y: {
            beginAtZero: true,

            grid: {
              color: 'rgba(148,163,184,.12)'
            }

          },

          x: {

            grid: {
              display: false
            }

          }

        },

        plugins: {

          title: {
            display: true,
            text: 'Documents'
          },

          legend: {
            position: 'bottom'
          }

        }

      }
    });
    this.charts.push(chart);
  }

  // Utility: destroy a chart tied to a ViewChild canvas (if present)
  private destroyChartInstance(ref?: ElementRef<HTMLCanvasElement>) {
    if (!ref) return;
    const canvas = ref.nativeElement;
    const idx = this.charts.findIndex(c => (c.canvas as HTMLCanvasElement) === canvas);
    if (idx >= 0) {
      try { this.charts[idx].destroy(); } catch { /* ignore */ }
      this.charts.splice(idx, 1);
    }
  }

  private destroyAllCharts() {
    this.charts.forEach(c => { try { c.destroy(); } catch { } });
    this.charts = [];
  }
}
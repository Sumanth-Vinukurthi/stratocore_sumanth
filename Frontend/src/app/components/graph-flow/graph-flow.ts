import {
    Component,
    EventEmitter,
    Input,
    Output,
    OnChanges,
    OnDestroy,
    SimpleChanges,
    HostListener,
    ChangeDetectorRef,
    inject
} from '@angular/core';

import { GraphFlowStep } from '../../models/chat-message';


interface FlowNode {

    key: string;

    label: string;

    shortLabel: string;

    icon: string;

    x: number;

    y: number;

    type?: 'start' | 'end' | 'normal';

}


@Component({

    selector: 'app-graph-flow',

    imports: [],

    templateUrl: './graph-flow.html',

    styleUrl: './graph-flow.css'

})
export class GraphFlow implements OnChanges, OnDestroy {

    private cdr = inject(ChangeDetectorRef);

    @Input()
    flow: GraphFlowStep[] = [];


    @Output()
    close = new EventEmitter<void>();


    /*
    |--------------------------------------------------------------------------
    | Complete visual pipeline
    |--------------------------------------------------------------------------
    |
    | These nodes are ALWAYS displayed.
    |
    | Backend decides which nodes were actually visited.
    | Visited nodes become active during the animation.
    |
    */

    readonly nodes: FlowNode[] = [

        {
            key: 'start',
            label: 'START',
            shortLabel: 'START',
            icon: 'play_arrow',
            x: 10,
            y: 155,
            type: 'start'
        },

        {
            key: 'guardrail',
            label: 'GUARDRAIL',
            shortLabel: 'GUARDRAIL',
            icon: 'shield',
            x: 105,
            y: 155
        },

        {
            key: 'entity_extraction_node',
            label: 'ENTITY EXTRACTION',
            shortLabel: 'ENTITY',
            icon: 'manage_search',
            x: 210,
            y: 155
        },

        /*
        * These THREE nodes are intentionally stacked vertically.
        * Entity fans out to all three.
        * All three converge into Reranking.
        */

        {
            key: 'tool_node',
            label: 'TOOL NODE',
            shortLabel: 'TOOLS',
            icon: 'build',
            x: 340,
            y: 75
        },

        {
            key: 'rag_retrieval_node',
            label: 'RAG RETRIEVAL',
            shortLabel: 'RAG',
            icon: 'database',
            x: 340,
            y: 155
        },

        {
            key: 'graph_rag_retrieval',
            label: 'GRAPH RAG',
            shortLabel: 'GRAPH RAG',
            icon: 'account_tree',
            x: 340,
            y: 235
        },

        {
            key: 'reranking_node',
            label: 'RERANKING',
            shortLabel: 'RERANK',
            icon: 'filter_list',
            x: 500,
            y: 155
        },

        {
            key: 'llm_node_for_rag',
            label: 'RAG LLM',
            shortLabel: 'LLM',
            icon: 'auto_awesome',
            x: 610,
            y: 155
        },

        {
            key: 'guardrail_final',
            label: 'FINAL VALIDATION',
            shortLabel: 'VALIDATE',
            icon: 'verified',
            x: 720,
            y: 155
        },

        {
            key: 'end',
            label: 'END',
            shortLabel: 'END',
            icon: 'flag',
            x: 825,
            y: 155,
            type: 'end'
        }

    ];


    /*
    |--------------------------------------------------------------------------
    | Animation state
    |--------------------------------------------------------------------------
    */

    activeStepIndex = -1;

    animationStages: string[][] = [];

    animationFinished = false;

    isRetryActive = false;

    private animationTimer: ReturnType<typeof setInterval> | null = null;


    /*
    |--------------------------------------------------------------------------
    | Backend flow normalization
    |--------------------------------------------------------------------------
    */

    normalizedFlow: GraphFlowStep[] = [];


    ngOnChanges(changes: SimpleChanges): void {

      if (!changes['flow']) {
          return;
      }


      this.normalizedFlow =
          (this.flow ?? []).map(step => ({
              node: this.normalizeNode(step.node),
              operation: step.operation
          }));


      /*
      * Backend does not return the final validation guardrail.
      *
      * If execution reaches the RAG LLM, visually append
      * the final validation step to the execution trace.
      */
      const reachesLlm =
          this.normalizedFlow.some(
              step => step.node === 'llm_node_for_rag'
          );


      const alreadyHasFinalGuardrail =
          this.normalizedFlow.some(
              step => step.node === 'guardrail_final'
          );


      if (
          reachesLlm &&
          !alreadyHasFinalGuardrail
      ) {

          this.normalizedFlow.push({

              node: 'guardrail_final',

              operation:
                  'Final response validation before completion.'

          });

      }


      this.buildAnimationStages();

      this.startAnimation();

  }


  private buildAnimationStages(): void {

      const stages: string[][] = [];

      const retrievalNodes = [
          'tool_node',
          'rag_retrieval_node',
          'graph_rag_retrieval'
      ];

      let retrievalStageAdded = false;

      for (const step of this.normalizedFlow) {

          const node = step.node;

          /*
          * The three retrieval branches execute as
          * one visual stage.
          */
          if (retrievalNodes.includes(node)) {

              if (!retrievalStageAdded) {

                  stages.push(retrievalNodes);

                  retrievalStageAdded = true;

              }

              continue;
          }

          stages.push([node]);

      }

      this.animationStages = stages;

  }


    /*
    |--------------------------------------------------------------------------
    | Start / replay animation
    |--------------------------------------------------------------------------
    */

    startAnimation(): void {

        this.stopAnimation();

        this.activeStepIndex = -1;

        this.animationFinished = false;

        this.isRetryActive = false;

        this.cdr.detectChanges();


        if (!this.animationStages.length) {

            this.animationFinished = true;

            this.cdr.detectChanges();

            return;

        }


        /*
        * Small opening delay.
        */
        setTimeout(() => {

            this.activeStepIndex = 0;

            this.updateAnimationState();

            this.cdr.detectChanges();


            /*
            * One stage every 1.4 seconds.
            *
            * The retrieval branch therefore lights up
            * together and remains visible long enough
            * for the jury to actually understand it.
            */
            this.animationTimer = setInterval(() => {

                if (
                    this.activeStepIndex >=
                    this.animationStages.length - 1
                ) {

                    this.stopAnimation();

                    this.animationFinished = true;

                    this.isRetryActive = false;

                    this.cdr.detectChanges();

                    return;

                }


                this.activeStepIndex++;

                this.updateAnimationState();

                this.cdr.detectChanges();

            }, 1400);

        }, 400);

    }


    replay(): void {

        this.startAnimation();

    }

    isEdgeActive(
        from: string,
        to: string
    ): boolean {

        /*
        * START → GUARDRAIL
        */
        if (from === 'start') {

            return (
                this.activeStepIndex >= 0 &&
                this.animationStages[0]?.includes(to)
            );

        }


        /*
        * Direct GUARDRAIL → END
        */
        if (
            from === 'guardrail' &&
            to === 'end'
        ) {

            return (
                this.animationFinished &&
                this.normalizedFlow.length === 1 &&
                this.normalizedFlow[0]?.node === 'guardrail'
            );

        }


        /*
        * Retry:
        *
        * RERANK → RAG
        */
        if (
            from === 'reranking_node' &&
            to === 'rag_retrieval_node'
        ) {

            return this.isRetryActive;

        }


        /*
        * Normal edge.
        *
        * Both nodes being in the active/visited execution
        * means the connection has been traversed.
        */
        return (
            this.isVisited(from) &&
            this.isVisited(to)
        );

    }

    hasCompletedRetry(): boolean {

        return this.normalizedFlow.some(
            (step, index) =>
                step.node === 'rag_retrieval_node' &&
                this.normalizedFlow[index - 1]?.node === 'reranking_node'
        );

    }

    isDirectGuardrailEndActive(): boolean {

        if (!this.animationFinished) {
            return false;
        }

        if (!this.normalizedFlow.length) {
            return false;
        }

        const lastStep =
            this.normalizedFlow[
                this.normalizedFlow.length - 1
            ];

        return lastStep.node === 'guardrail';
    }


    private updateAnimationState(): void {

        this.isRetryActive = false;


        if (this.activeStepIndex < 0) {

            return;

        }


        const currentStage =
            this.animationStages[
                this.activeStepIndex
            ];


        /*
        * Retry stage occurs when the current stage
        * contains RAG and the previous stage was RERANK.
        */
        const previousStage =
            this.animationStages[
                this.activeStepIndex - 1
            ];


        if (
            currentStage?.includes('rag_retrieval_node') &&
            previousStage?.includes('reranking_node')
        ) {

            this.isRetryActive = true;

        }

    }


    private stopAnimation(): void {

        if (this.animationTimer) {

            clearInterval(this.animationTimer);

            this.animationTimer = null;

        }

    }


    ngOnDestroy(): void {

        this.stopAnimation();

    }


    /*
    |--------------------------------------------------------------------------
    | Node state helpers
    |--------------------------------------------------------------------------
    */

    isVisited(nodeKey: string): boolean {

        if (nodeKey === 'start') {

            return true;

        }


        if (nodeKey === 'end') {

            return this.animationFinished;

        }


        /*
        * Everything inside a completed animation stage
        * is considered visited.
        */
        for (
            let i = 0;
            i <= this.activeStepIndex;
            i++
        ) {

            if (
                this.animationStages[i]?.includes(nodeKey)
            ) {

                return true;

            }

        }


        return false;

    }


    isCurrent(nodeKey: string): boolean {

        if (this.activeStepIndex < 0) {

            return false;

        }


        return (
            this.animationStages[
                this.activeStepIndex
            ]?.includes(nodeKey) ?? false
        );

    }


    hasEverVisited(nodeKey: string): boolean {

        return this.normalizedFlow
            .some(
                step => step.node === nodeKey
            );

    }


    getVisitCount(nodeKey: string): number {

        return this.normalizedFlow.filter(
            step => step.node === nodeKey
        ).length;

    }


    getOperation(nodeKey: string): string {

        /*
        * Final hardcoded guardrail.
        *
        * Backend doesn't return this second guardrail.
        */

        if (nodeKey === 'guardrail_final') {

            return 'Final response validation before completion.';

        }


        const step =
            this.normalizedFlow
                .find(
                    item => item.node === nodeKey
                );


        return step?.operation
            ?? 'Node was not visited during this execution.';

    }


    getCurrentNodeLabel(): string {

        if (this.activeStepIndex < 0) {

            return 'Preparing execution...';

        }


        if (this.animationFinished) {

            return 'Execution complete';

        }


        const currentStage =
            this.animationStages[
                this.activeStepIndex
            ];


        if (!currentStage?.length) {

            return 'Processing';

        }


        if (
            currentStage.length === 3 &&
            currentStage.includes('tool_node') &&
            currentStage.includes('rag_retrieval_node') &&
            currentStage.includes('graph_rag_retrieval')
        ) {

            return 'RETRIEVAL PIPELINE';

        }


        const node =
            this.nodes.find(
                item =>
                    item.key === currentStage[0]
            );


        return node?.label ?? currentStage[0];

    }


    getCurrentOperation(): string {

        if (this.activeStepIndex < 0) {

            return '';

        }


        const currentStage =
            this.animationStages[
                this.activeStepIndex
            ];


        if (!currentStage?.length) {

            return '';

        }


        /*
        * Retrieval branch.
        *
        * Show a combined live-operation message.
        */
        if (
            currentStage.length === 3 &&
            currentStage.includes('tool_node') &&
            currentStage.includes('rag_retrieval_node') &&
            currentStage.includes('graph_rag_retrieval')
        ) {

            const operations =
                currentStage
                    .map(node =>
                        this.normalizedFlow.find(
                            step => step.node === node
                        )?.operation
                    )
                    .filter(
                        (operation): operation is string =>
                            !!operation
                    );


            return operations.length
                ? operations.join(' • ')
                : 'Running parallel retrieval operations...';

        }


        return this.normalizedFlow.find(
            step =>
                step.node === currentStage[0]
        )?.operation ?? '';

    }


    private normalizeNode(node: string): string {

        const normalized =
            (node ?? '')
                .trim()
                .toLowerCase();


        return normalized;

    }


    /*
    |--------------------------------------------------------------------------
    | Close
    |--------------------------------------------------------------------------
    */

    closeFlow(): void {

        this.stopAnimation();
        
        this.close.emit();
        
        this,this.cdr.detectChanges();
    }


    @HostListener(
        'document:keydown.escape'
    )
    onEscape(): void {

        this.closeFlow();

    }

}
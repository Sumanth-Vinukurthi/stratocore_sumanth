export interface GraphFlowStep {

    node: string;

    operation: string;

}

export interface ChatMessage {

    id: number;

    sender: 'user' | 'assistant';

    response: string;

    loading: boolean;

    streaming: boolean;

    timestamp: Date;

    chunks?: string[];

    filePath?: string;

    audioPath?: string;

    sources?: string[];

    isLatest?: boolean;

    feedbackSubmitted?: boolean;
    
    feedbackOpen?: boolean;

    tokenUsage?:{
        input_tokens:number;
        output_tokens:number;
        total_tokens:number;
        cost:number;
    }

    graphFlow?: GraphFlowStep[];
}

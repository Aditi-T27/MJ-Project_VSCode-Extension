export type Endpoint = {
  method: string;
  endpoint: string;
  body?: any;
  description?: string;
  parameters?: Array<{
    name: string;
    type: string;
    location: 'path' | 'query' | 'header';
    description: string;
  }>;
  responses?: number[]; // Array of expected status codes (e.g., [200, 400])
  permissions?: string;
};

// interface ErrorDetails {
//   code: string;
//   message: string;
//   details: string;
// }

// export interface Endpoint {
//   id: number;
//   method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
//   path: string;
//   status: 'success' | 'error';
//   responseTime: number;
//   response?: any;
//   error?: ErrorDetails;
//   timestamp: string;
// }

export interface AnalysisResult {
  port: number;
  endpoints: Endpoint[];
}
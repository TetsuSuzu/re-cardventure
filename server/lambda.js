// AWS Lambda entry point (used by the SAM template in infra/). Handler: lambda.handler
import serverless from 'serverless-http'
import app from './index.js'

export const handler = serverless(app)

import { withdrawCredit } from '@/api-core/controllers/CreditController'
import type { NextApiRequest, NextApiResponse } from 'next'

import { middleware } from '@/functions/middleware'

const handler = async (req: NextApiRequest, res: NextApiResponse<any>): Promise<void> => {
  if(await middleware(req, res)){
    await withdrawCredit(req, res)
  }
}

export default handler

import { getDepositAddress } from '@/api-core/controllers/UserController'
import type { NextApiRequest, NextApiResponse } from 'next'

import { middleware } from '@/functions/middleware'

const handler = async (req: NextApiRequest, res: NextApiResponse<any>): Promise<void> => {
  if(await middleware(req, res)){
    await getDepositAddress(req, res)
  }
}

export default handler

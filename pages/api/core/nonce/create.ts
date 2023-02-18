import { createNonce } from '@/api-core/controllers/NonceController'
import type { NextApiRequest, NextApiResponse } from 'next'

import { middleware } from '@/functions/middleware'

const handler = async (req: NextApiRequest, res: NextApiResponse<any>): Promise<void> => {
  if(await middleware(req, res)){
    await createNonce(req, res)
  }
}

export default handler

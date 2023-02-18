import { authorizeUser } from '@/api-core/controllers/UserController'
import { middleware } from '@/functions/middleware'
import type { NextApiRequest, NextApiResponse } from 'next'

const handler = async (req: NextApiRequest, res: NextApiResponse): Promise<void> => {
  if(await middleware(req, res)){
    await authorizeUser(req, res)
  }
}

export default handler

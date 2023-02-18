import { play } from '@/api-core/controllers/GameController';
import type { NextApiRequest, NextApiResponse } from 'next'


const handler = async (req: NextApiRequest, res: NextApiResponse): Promise<void> => {
  const result = await play(req.body);
  const returnData = {hilo: true, ...result}
  return res.status(200).json({ result: returnData });
}

export default handler

import type { NextApiRequest, NextApiResponse } from 'next'


interface Data {
  name: string;
}

const handler = async (req: NextApiRequest, res: NextApiResponse<Data>): Promise<void> => {
  res.status(200).json({ name: "Daniel" })
}

export default handler

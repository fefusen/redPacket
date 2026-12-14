import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("RedPacketModule", (m) => {
  const redPacket = m.contract("RedPacket");
  return { redPacket };
});
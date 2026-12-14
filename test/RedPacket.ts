import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

describe("RedPacket", function () {
  // 公共准备：部署合约，并发一个 0.001 ETH、分 2 份的等额红包
  async function setup() {
    const [owner, alice, bob] = await ethers.getSigners();
    const redPacket = await ethers.deployContract("RedPacket");
    const deadline = (await networkHelpers.time.latest()) + 600;
    await redPacket.createRedPacket(2, true, deadline, {
      value: ethers.parseEther("0.001"),
    });
    return { redPacket, owner, alice, bob, deadline };
  }

  it("领取后剩余份数减 1，并触发事件", async function () {
    const { redPacket, alice } = await setup();

    await expect(redPacket.connect(alice).receiveRedPacket(0))
      .to.emit(redPacket, "PacketReceived")
      .withArgs(0n, alice.address, ethers.parseEther("0.0005"));

    const packet = await redPacket.redPackets(0);
    expect(packet.totalCount).to.equal(1n);
  });

  it("同一个人不能重复领取", async function () {
    const { redPacket, alice } = await setup();
    await redPacket.connect(alice).receiveRedPacket(0);

    await expect(
      redPacket.connect(alice).receiveRedPacket(0),
    ).to.be.revertedWith("You have already received the red packet");
  });

  it("过期后，发红包的人可以取回剩余的钱", async function () {
    const { redPacket, owner, alice, deadline } = await setup();
    await redPacket.connect(alice).receiveRedPacket(0);

    // 把模拟链的时间快进到过期之后
    await networkHelpers.time.increaseTo(deadline + 1);

    await expect(redPacket.connect(owner).refundRedPackets(0))
      .to.emit(redPacket, "PacketRefund")
      .withArgs(0n, owner.address, ethers.parseEther("0.0005"));
  });

  it("随机红包：每个人都能领到钱，最后正好分光", async function () {
    const [, ...users] = await ethers.getSigners();
    const redPacket = await ethers.deployContract("RedPacket");
    const address = await redPacket.getAddress();
    const total = ethers.parseEther("0.01");

    // 金额是随机的，只测一次可能碰巧通过，所以重复发 10 个红包，每个 5 份
    for (let id = 0; id < 10; id++) {
      const deadline = (await networkHelpers.time.latest()) + 600;
      await redPacket.createRedPacket(5, false, deadline, { value: total });

      for (const user of users.slice(0, 5)) {
        // 领取前后合约余额的差，就是这个人领到的金额
        const before = await ethers.provider.getBalance(address);
        await redPacket.connect(user).receiveRedPacket(id);
        const after = await ethers.provider.getBalance(address);
        expect(before - after).to.be.greaterThan(0n);
      }

      // 全部领完后，红包里和合约里都不应该有剩余的钱
      const packet = await redPacket.redPackets(id);
      expect(packet.totalCount).to.equal(0n);
      expect(packet.totalAmount).to.equal(0n);
      expect(await ethers.provider.getBalance(address)).to.equal(0n);
    }
  });
});

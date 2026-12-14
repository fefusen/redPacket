// SPDX-License-Identifier: GPL-3.0
pragma solidity >=0.8.0 <0.9.2;

contract RedPacket {
    // 下一个红包编号
    uint256 public nextId;
    // 红包编号
    mapping(uint256 => RedPacketInfo) public redPackets;
    // 谁领过红包编号
    mapping(uint256 => mapping(address => bool)) public redPacketReceived;
    // 红包信息结构体
    struct RedPacketInfo {
        address sender;
        uint256 totalAmount;
        uint256 totalCount;
        bool isEqual;
        uint256 deadline;
    }

    // 事件，红包创建
    event PacketCreated(uint256 indexed id, address indexed creator, uint256 amount, uint256 count);

    // 创建红包
    function createRedPacket(uint256 count, bool equal, uint256 deadline) external payable {
        require(msg.value >= count, "Amount too small");
        require(count > 0, "Count must be greater than 0");
        require(deadline > block.timestamp, "Deadline must be in the future");

        // 创建红包信息
        redPackets[nextId] = RedPacketInfo({
            sender: msg.sender,
            totalAmount: msg.value,
            totalCount: count,
            isEqual: equal,
            deadline: deadline
        });

        emit PacketCreated(nextId, msg.sender, msg.value, count);
        nextId++;
    }

    // 事件，红包领取
    event PacketReceived(uint256 indexed id, address indexed user, uint256 amount);

    // 领取红包
    function receiveRedPacket(uint256 id) external {
        RedPacketInfo storage packet = redPackets[id];
        require(!redPacketReceived[id][msg.sender], "You have already received the red packet");
        require(packet.totalCount > 0, "No more red packets available");
        require(packet.totalAmount > 0, "No more red packets available");
        require(block.timestamp <= packet.deadline, "Red packet has expired");

        uint256 amount;
        if (packet.totalCount == 1) {
            amount = packet.totalAmount;
        } else {
            if (packet.isEqual) {
                amount = packet.totalAmount / packet.totalCount;
            } else {
                // 二倍均值法：范围是 1 到「剩余平均值 * 2 - 1」
                uint256 max = (packet.totalAmount / packet.totalCount) * 2 - 1;
                amount = uint256(keccak256(abi.encodePacked(block.prevrandao, block.timestamp, msg.sender, packet.totalCount))) % max + 1;
            }
        }
        
        // 标记已经得到红包
        redPacketReceived[id][msg.sender] = true;
        // 红包总是减一
        packet.totalCount--;
        // 红包总金额减少
        packet.totalAmount -= amount;

        // 转账给领取者
        (bool success,) = payable(msg.sender).call{value: amount}("");
        require(success, "Failed to transfer ETH");
        emit PacketReceived(id, msg.sender, amount);
    }

    // 事件，收回红包
    event PacketRefund(uint256 indexed id, address indexed creator, uint256 amount);

    // 红包过期收回红包
    function refundRedPackets(uint256 id) external {
        RedPacketInfo storage packet = redPackets[id];
        require(msg.sender == packet.sender, "Only the sender can refund the red packet");
        require(block.timestamp > packet.deadline, "Red packet has not expired yet");
        // 执行退款逻辑
        uint256 remainingAmount = packet.totalAmount;
        require(remainingAmount > 0, "No remaining amount to refund");
        packet.totalAmount = 0; // 防止重入攻击
        (bool success,) = packet.sender.call{value: remainingAmount}("");
        require(success, "Refund failed");
        emit PacketRefund(id, packet.sender, remainingAmount);
    }
}
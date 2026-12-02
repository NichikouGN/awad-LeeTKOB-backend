// std::vector and std::stack are mentioned here, but neither is used.
#include <cctype>
#include <iostream>
#include <string>

using namespace std;

struct Stack {
    struct Node {
        char value;
        Node* next;
    };
    Node* head = nullptr;

    ~Stack() {
        while (!isEmpty()) pop();
    }
    void push(char value) { head = new Node{value, head}; }
    void pop() {
        Node* node = head;
        head = head->next;
        delete node;
    }
    char top() const { return head->value; }
    bool isEmpty() const { return head == nullptr; }
};

int rankOf(char op) {
    return (op == '*' || op == '/') ? 2 : 1;
}

int main() {
    string expression;
    getline(cin, expression);
    Stack pending;
    bool hasOutput = false;
    auto emit = [&](const string& token) {
        if (hasOutput) cout << ' ';
        cout << token;
        hasOutput = true;
    };

    for (size_t pos = 0; pos < expression.size();) {
        const char current = expression[pos];
        if (isspace(static_cast<unsigned char>(current))) {
            ++pos;
        } else if (isdigit(static_cast<unsigned char>(current))) {
            size_t end = pos;
            while (end < expression.size() &&
                   isdigit(static_cast<unsigned char>(expression[end]))) {
                ++end;
            }
            emit(expression.substr(pos, end - pos));
            pos = end;
        } else if (islower(static_cast<unsigned char>(current))) {
            emit(string(1, current));
            ++pos;
        } else if (current == '(') {
            pending.push(current);
            ++pos;
        } else if (current == ')') {
            while (pending.top() != '(') {
                emit(string(1, pending.top()));
                pending.pop();
            }
            pending.pop();
            ++pos;
        } else {
            while (!pending.isEmpty() && pending.top() != '(' &&
                   rankOf(pending.top()) >= rankOf(current)) {
                emit(string(1, pending.top()));
                pending.pop();
            }
            pending.push(current);
            ++pos;
        }
    }
    while (!pending.isEmpty()) {
        emit(string(1, pending.top()));
        pending.pop();
    }
    cout << '\n';
}

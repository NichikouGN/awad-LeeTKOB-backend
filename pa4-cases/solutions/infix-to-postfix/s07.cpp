#include <cctype>
#include <iostream>
#include <string>

using namespace std;

class Stack {
    struct Node {
        char value;
        Node* next;
    };
    Node* head = nullptr;

public:
    Stack() = default;
    Stack(const Stack&) = delete;
    Stack& operator=(const Stack&) = delete;
    ~Stack() {
        while (!isEmpty()) pop();
    }
    void push(char value) { head = new Node{value, head}; }
    void pop() {
        Node* removed = head;
        head = head->next;
        delete removed;
    }
    char top() const { return head->value; }
    bool isEmpty() const { return head == nullptr; }
};

int strength(char op) { return op == '*' || op == '/' ? 2 : 1; }

int main() {
    string line;
    getline(cin, line);
    Stack ops;
    string output;
    bool separated = false;
    auto append = [&](const string& token) {
        if (separated) output += ' ';
        output += token;
        separated = true;
    };

    for (size_t i = 0; i < line.size();) {
        char ch = line[i];
        if (isspace(static_cast<unsigned char>(ch))) {
            ++i;
        } else if (isdigit(static_cast<unsigned char>(ch))) {
            size_t begin = i;
            do {
                ++i;
            } while (i < line.size() &&
                     isdigit(static_cast<unsigned char>(line[i])));
            append(line.substr(begin, i - begin));
        } else if (islower(static_cast<unsigned char>(ch))) {
            append(string(1, ch));
            ++i;
        } else if (ch == '(') {
            ops.push(ch);
            ++i;
        } else if (ch == ')') {
            while (ops.top() != '(') {
                append(string(1, ops.top()));
                ops.pop();
            }
            ops.pop();
            ++i;
        } else {
            while (!ops.isEmpty() && ops.top() != '(' &&
                   strength(ops.top()) >= strength(ch)) {
                append(string(1, ops.top()));
                ops.pop();
            }
            ops.push(ch);
            ++i;
        }
    }
    while (!ops.isEmpty()) {
        append(string(1, ops.top()));
        ops.pop();
    }
    cout << output << '\n';
}
